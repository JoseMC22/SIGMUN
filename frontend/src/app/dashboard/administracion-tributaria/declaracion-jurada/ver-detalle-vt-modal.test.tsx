import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import VerDetalleVtModal from "./ver-detalle-vt-modal";
import { getDetalleVTAction } from "@/actions/administracion-tributaria/declaracion-jurada";

vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getDetalleVTAction: vi.fn(),
}));

const mockedDetalleVT = vi.mocked(getDetalleVTAction);

const detalleData = {
  documento: "Orden de Pago PREDIAL-123-2024",
  codigo: "000123",
  contribuyente: "JUAN PEREZ",
  cargo: "45-2026",
  fechaRegistro: "2024-05-10",
  montoTotal: 117,
  detalles: [
    { isChild: false, periodo: "2024", insoluto: 100, reajuste: 10, costoEmision: 5, mora: 2, total: 117, groupId: "G1" },
    { isChild: true, periodo: "01", insoluto: 60, reajuste: 6, costoEmision: 3, mora: 1, total: 70, groupId: "G1" },
  ],
};

function renderModal() {
  return render(
    <VerDetalleVtModal isOpen onClose={() => {}} idrecibo="30001" />,
  );
}

describe("VerDetalleVtModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedDetalleVT.mockResolvedValue({ success: true, data: detalleData });
  });

  it("muestra documento, cabecera, columnas, fila padre y monto total; la hija queda oculta hasta marcar el padre", async () => {
    renderModal();

    await waitFor(() =>
      expect(screen.getByText("Orden de Pago PREDIAL-123-2024")).toBeTruthy(),
    );
    expect(screen.getByText("000123")).toBeTruthy();
    expect(screen.getByText("JUAN PEREZ")).toBeTruthy();
    expect(screen.getByText("45-2026")).toBeTruthy();
    expect(screen.getByText("2024-05-10")).toBeTruthy();

    // Columnas de la tabla
    expect(screen.getByText("Periodos")).toBeTruthy();
    expect(screen.getByText("Insoluto")).toBeTruthy();
    expect(screen.getByText("Reajuste")).toBeTruthy();
    expect(screen.getByText("Costo Emisión")).toBeTruthy();
    expect(screen.getByText("Mora")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();

    // Fila padre visible
    expect(screen.getByText("2024")).toBeTruthy();
    // Fila hija oculta inicialmente (legacy tr.chk<id> display:none)
    expect(screen.queryByText("01")).toBeNull();

    const table = screen.getByRole("table");
    // Solo el padre tiene checkbox
    const checkboxes = within(table).getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(1);
    fireEvent.click(checkboxes[0]);

    // Tras marcar el padre, la hija de su mismo grupo se muestra
    await waitFor(() => expect(screen.getByText("01")).toBeTruthy());

    // Monto Total readonly con el valor formateado
    expect(screen.getByDisplayValue("117.00")).toBeTruthy();
  });

  it("muestra el mensaje de error cuando la acción falla", async () => {
    mockedDetalleVT.mockResolvedValue({
      success: false,
      error: "No se encontró el detalle del valor.",
    });
    renderModal();

    await waitFor(() =>
      expect(screen.getByText("No se encontró el detalle del valor.")).toBeTruthy(),
    );
  });

  it("el botón Salir llama a onClose", async () => {
    const onClose = vi.fn();
    render(<VerDetalleVtModal isOpen onClose={onClose} idrecibo="30001" />);

    await waitFor(() =>
      expect(screen.getByText("Orden de Pago PREDIAL-123-2024")).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salir" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
