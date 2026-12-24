import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";

vi.mock("@/actions/cobranza/multas-administrativas", () => ({
  getContribuyenteMultaAdminAction: vi.fn(),
  listMultasAdminAction: vi.fn(),
  eliminarMultaAdminAction: vi.fn(),
}));

vi.mock("./multa-admin-modal", () => ({
  default: ({ numeroMulta }: { numeroMulta?: string }) => (
    <div data-testid="multa-admin-modal">{numeroMulta ?? "nuevo"}</div>
  ),
}));

import {
  eliminarMultaAdminAction,
  getContribuyenteMultaAdminAction,
  listMultasAdminAction,
} from "@/actions/cobranza/multas-administrativas";
import type { MultaAdminRow } from "@/actions/cobranza/multas-administrativas";
import MultasAdminClient from "./multas-admin-client";

const mockedHeader = vi.mocked(getContribuyenteMultaAdminAction);
const mockedList = vi.mocked(listMultasAdminAction);
const mockedDelete = vi.mocked(eliminarMultaAdminAction);

const mockRows: MultaAdminRow[] = [
  {
    numeroMulta: "0000037940",
    preimpreso: ",",
    annoMulta: "2016",
    fechaMulta: "21/04/2016",
    infraccion: "02SAL 1 103 2",
    montoMulta: 197.5,
    estado: "2",
    descripcionEstado: "A",
    cantidad: 1,
    base: 3950,
    fechaNotificacion: "21/04/2016",
    eResolucion: "1",
    autoridad: "RENATO NEYRA CABRERA",
  },
];

describe("MultasAdminClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedHeader.mockResolvedValue({
      success: true,
      data: {
        codigo: "0200002",
        numDoc: "21461856",
        nombre: "JOSE GIL MEDRANO CACERES",
        idTipocontri: "01",
      },
    });
    mockedList.mockResolvedValue({
      success: true,
      data: mockRows,
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
    mockedDelete.mockResolvedValue({
      success: true,
      message: "se elimino correctamente",
    });
  });

  it("loads the contributor header and renders the legacy multas grid", async () => {
    render(<MultasAdminClient codigo="0200002" />);

    await screen.findByText("0000037940");

    expect(mockedHeader).toHaveBeenCalledWith("0200002");
    expect(mockedList).toHaveBeenCalledWith("0200002", 1, 10);

    // Cabecera legacy: Codigo / Nro. Documento / Nombres en inputs readonly.
    expect(screen.getByDisplayValue("0200002")).toBeTruthy();
    expect(screen.getByDisplayValue("21461856")).toBeTruthy();
    expect(screen.getByDisplayValue("JOSE GIL MEDRANO CACERES")).toBeTruthy();
    expect(
      screen.getByText("Mantenimiento de Multas Administrativas"),
    ).toBeTruthy();

    const headers = screen
      .getAllByRole("columnheader")
      .map((th) => th.textContent);
    expect(headers).toEqual([
      "#",
      "Preimp.",
      "Año",
      "# Multa",
      "Fecha",
      "Infracción",
      "Monto",
      "Estado",
      "Cantidad",
      "Base",
      "F. Notificación",
      "Acciones",
    ]);

    expect(screen.getByText("197.50")).toBeTruthy();
    expect(screen.getByText("3,950.00")).toBeTruthy();
    expect(screen.getByTitle("Multa con resolución")).toBeTruthy();
  });

  it("opens the modal for Nuevo and for Editar", async () => {
    const { unmount } = render(<MultasAdminClient codigo="0200002" />);
    await screen.findByText("0000037940");

    fireEvent.click(screen.getByRole("button", { name: /Nuevo/ }));
    expect(screen.getByTestId("multa-admin-modal").textContent).toBe("nuevo");

    unmount();
    render(<MultasAdminClient codigo="0200002" />);
    await screen.findByText("0000037940");

    fireEvent.click(
      screen.getByRole("button", { name: "Editar multa 0000037940" }),
    );
    expect(screen.getByTestId("multa-admin-modal").textContent).toContain(
      "0000037940",
    );
  });

  it("deletes a multa after confirmation and reloads the list", async () => {
    render(<MultasAdminClient codigo="0200002" />);
    await screen.findByText("0000037940");

    fireEvent.click(
      screen.getByRole("button", { name: "Eliminar multa 0000037940" }),
    );

    const dialog = await screen.findByText(/Seguro de eliminar la multa/i);
    expect(dialog).toBeTruthy();

    const confirm = screen
      .getAllByRole("button", { name: "Eliminar" })
      .find((btn) => within(btn).queryByText("Eliminar"));
    expect(confirm).toBeTruthy();
    fireEvent.click(confirm as HTMLElement);

    await waitFor(() => {
      expect(mockedDelete).toHaveBeenCalledWith("0200002", "0000037940");
    });
    expect(mockedList).toHaveBeenCalledTimes(2);
  });
});
