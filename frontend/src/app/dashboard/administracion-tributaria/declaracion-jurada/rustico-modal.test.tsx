import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RusticoModal from "./rustico-modal";
import {
  getRusticoGridAction,
  crearRusticoAction,
  getRusticoModificarAction,
  grabarRusticoAction,
  eliminarRusticoAction,
  getRusticoArancelAction,
  type RusticoGridRow,
} from "@/actions/administracion-tributaria/declaracion-jurada";

// Mock server actions so the modal's effects resolve without network.
vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getRusticoGridAction: vi.fn(),
  crearRusticoAction: vi.fn(),
  getRusticoModificarAction: vi.fn(),
  grabarRusticoAction: vi.fn(),
  eliminarRusticoAction: vi.fn(),
  getRusticoArancelAction: vi.fn(),
}));

const mockedGrid = vi.mocked(getRusticoGridAction);
const mockedCrear = vi.mocked(crearRusticoAction);
const mockedModificar = vi.mocked(getRusticoModificarAction);
const mockedGrabar = vi.mocked(grabarRusticoAction);
const mockedEliminar = vi.mocked(eliminarRusticoAction);
const mockedArancel = vi.mocked(getRusticoArancelAction);

const ROWS: RusticoGridRow[] = [
  { idx: "101", tierra: "RIEGO PACIFICO", catego: "3ER RANGO", arancel: "0.75", hectaria: "1.5000", valuo: "1.13" },
  { idx: "102", tierra: "SECANO", catego: "5TO RANGO", arancel: "0.25", hectaria: "2.2500", valuo: "0.56" },
];

const MODIFICAR_DATA = {
  clasificaciones: [
    { value: "01", label: "RIEGO PACIFICO" },
    { value: "02", label: "SECANO" },
  ],
  categorias: [
    { value: "1", label: "1ER RANGO" },
    { value: "3", label: "3ER RANGO" },
  ],
  actual: {
    idx: "101",
    idArancel: "01",
    idCategoria: "1",
    arancel: "0.75",
    hectareas: "1.5000",
    valuo: "1.13",
  },
};

const baseProps = {
  isOpen: true,
  onClose: vi.fn(),
  codigo: "0279126",
  anno: "2026",
  codPred: "P01",
  anexo: "1",
  subAnexo: "0",
};

// Selecciona la primera fila y abre el submodal de edición.
async function abrirSubmodalEdicion() {
  fireEvent.click(screen.getByText("RIEGO PACIFICO"));
  fireEvent.click(screen.getByRole("button", { name: "Modificar" }));
  await waitFor(() => {
    expect(screen.getByText("Modificar Rústico")).toBeInTheDocument();
  });
}

describe("RusticoModal - grilla y selección", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Terreno Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
    mockedArancel.mockResolvedValue({ success: true, data: { arancel: "0.50" } });
  });

  it("carga la grilla al abrir, permite seleccionar una fila y cierra con Cerrar", async () => {
    const onClose = vi.fn();
    render(<RusticoModal {...baseProps} onClose={onClose} />);

    // La grilla se pide con las 5 claves del predio.
    expect(mockedGrid).toHaveBeenCalledWith({
      codigo: "0279126",
      anno: "2026",
      codPred: "P01",
      anexo: "1",
      subAnexo: "0",
    });

    await screen.findByText("RIEGO PACIFICO");
    expect(screen.getByText("SECANO")).toBeInTheDocument();

    // Números formateados: arancel/valuo 2 decimales, hectáreas 4.
    expect(screen.getByText("0.75")).toBeInTheDocument();
    expect(screen.getByText("1.13")).toBeInTheDocument();
    expect(screen.getByText("1.5000")).toBeInTheDocument();

    // Selección de una sola fila (highlight).
    const fila = screen.getByText("RIEGO PACIFICO").closest("tr");
    expect(fila).toBeTruthy();
    fireEvent.click(fila as HTMLElement);
    expect((fila as HTMLElement).className).toContain("bg-sat-cyan/10");

    // Cerrar cierra el modal.
    fireEvent.click(screen.getByText("Cerrar"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("muestra el mensaje vacío cuando la grilla no tiene terrenos y no borra la grilla en error", async () => {
    mockedGrid.mockResolvedValue({ success: true, data: [] });
    const { unmount } = render(<RusticoModal {...baseProps} />);
    expect(await screen.findByText("Sin terrenos registrados")).toBeInTheDocument();
    unmount();

    // Un error de recarga muestra el banner role="alert" sin limpiar las filas previas.
    mockedGrid
      .mockResolvedValueOnce({ success: true, data: ROWS })
      .mockResolvedValueOnce({ success: false, error: "Error de SP" });
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sí" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Error de SP");
    expect(screen.getByText("RIEGO PACIFICO")).toBeInTheDocument();
  });

  it("Agregar pide confirmación, llama crearRusticoAction y recarga la grilla", async () => {
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");

    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    expect(
      await screen.findByText("Se ingresara un nuevo terreno, Seguro de Continuar?"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => {
      expect(mockedCrear).toHaveBeenCalledWith({
        codigo: "0279126",
        anno: "2026",
        codPred: "P01",
        anexo: "1",
        subAnexo: "0",
      });
    });
    // Recarga de la grilla después de crear (2 llamadas: apertura + reload).
    await waitFor(() => expect(mockedGrid).toHaveBeenCalledTimes(2));
  });
});

describe("RusticoModal - Modificar (submodal de edición)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Terreno Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
    mockedArancel.mockResolvedValue({ success: true, data: { arancel: "0.50" } });
  });

  it("sin fila seleccionada muestra 'Seleccione el Predio' y no abre el submodal", async () => {
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");

    fireEvent.click(screen.getByRole("button", { name: "Modificar" }));
    expect(await screen.findByText("Seleccione el Predio")).toBeInTheDocument();
    expect(mockedModificar).not.toHaveBeenCalled();
  });

  it("submodal precargado, recálculo de arancel/valor, validaciones y Grabar", async () => {
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");
    await abrirSubmodalEdicion();

    // La carga del submodal pide los datos del idx seleccionado.
    expect(mockedModificar).toHaveBeenCalledWith("101");

    // Campos precargados con la fila actual.
    const selClas = screen.getByLabelText("Clasificación") as HTMLSelectElement;
    const selCat = screen.getByLabelText("Categoría") as HTMLSelectElement;
    const inpArea = screen.getByLabelText("Area Terreno (ha)") as HTMLInputElement;
    const inpArancel = screen.getByLabelText("Arancel") as HTMLInputElement;
    const inpValuo = screen.getByLabelText("Valor de Terreno") as HTMLInputElement;
    expect(selClas.value).toBe("01");
    expect(selCat.value).toBe("1");
    expect(inpArea.value).toBe("1.5000");
    expect(inpArancel.value).toBe("0.75");
    expect(inpValuo.value).toBe("1.13");

    // Cambiar la clasificación (categoría ya seleccionada) recalcula arancel y valor.
    fireEvent.change(selClas, { target: { value: "02" } });
    await waitFor(() => {
      expect(mockedArancel).toHaveBeenCalledWith({
        getvalue: "101",
        cbClasificacion: "02",
        cbinCategoria: "1",
      });
    });
    await waitFor(() => expect(inpArancel.value).toBe("0.50"));
    // valuo = hectareas × arancel = 1.5000 × 0.50
    expect(inpValuo.value).toBe("0.75");

    // Grabar sin clasificación muestra el aviso y no llama a grabarRusticoAction.
    fireEvent.change(selClas, { target: { value: "" } });
    fireEvent.change(selCat, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    expect(await screen.findByText("Debe seleccionar la clasificacion")).toBeInTheDocument();
    expect(mockedGrabar).not.toHaveBeenCalled();

    // Grabar sin categoría muestra el aviso de categoría.
    fireEvent.change(selClas, { target: { value: "02" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    expect(await screen.findByText("Debe seleccionar la categoria")).toBeInTheDocument();
    expect(mockedGrabar).not.toHaveBeenCalled();

    // Grabar con datos válidos: llama a grabarRusticoAction, muestra el mensaje,
    // cierra el submodal y recarga la grilla.
    fireEvent.change(selCat, { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    await waitFor(() => {
      expect(mockedGrabar).toHaveBeenCalledWith({
        idx: "101",
        cbClasificacion: "02",
        cbinCategoria: "1",
        txtareaterreno: "1.5000",
      });
    });
    expect(await screen.findByText("Terreno Actualizado Correctamente")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Modificar Rústico")).not.toBeInTheDocument();
    });
    await waitFor(() => expect(mockedGrid).toHaveBeenCalledTimes(2));
  });

  it("cambiar solo la categoría también recalcula el arancel", async () => {
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");
    await abrirSubmodalEdicion();

    const selCat = screen.getByLabelText("Categoría") as HTMLSelectElement;
    fireEvent.change(selCat, { target: { value: "3" } });
    await waitFor(() => {
      expect(mockedArancel).toHaveBeenCalledWith({
        getvalue: "101",
        cbClasificacion: "01",
        cbinCategoria: "3",
      });
    });
    const inpArancel = screen.getByLabelText("Arancel") as HTMLInputElement;
    await waitFor(() => expect(inpArancel.value).toBe("0.50"));
  });
});

describe("RusticoModal - Eliminar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Terreno Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
    mockedArancel.mockResolvedValue({ success: true, data: { arancel: "0.50" } });
  });

  it("sin selección muestra 'Seleccione el terreno'; con selección confirma y elimina", async () => {
    render(<RusticoModal {...baseProps} />);
    await screen.findByText("RIEGO PACIFICO");

    // Sin selección: aviso y ninguna llamada.
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Seleccione el terreno")).toBeInTheDocument();
    expect(mockedEliminar).not.toHaveBeenCalled();

    // Con selección: confirmación → eliminarRusticoAction + recarga de grilla.
    fireEvent.click(screen.getByText("RIEGO PACIFICO"));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(
      await screen.findByText("Se eliminara la instalacion, Seguro de Continuar?"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(mockedEliminar).toHaveBeenCalledWith("101"));
    await waitFor(() => expect(mockedGrid).toHaveBeenCalledTimes(2));
  });
});

describe("RusticoModal - ESC cierra solo el modal tope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Terreno Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
    mockedArancel.mockResolvedValue({ success: true, data: { arancel: "0.50" } });
  });

  it("con el submodal abierto, un ESC cierra solo el submodal; el segundo cierra el modal Rústico", async () => {
    const onClose = vi.fn();
    render(<RusticoModal {...baseProps} onClose={onClose} />);
    await screen.findByText("RIEGO PACIFICO");
    await abrirSubmodalEdicion();

    // Primer ESC: cierra SOLO el submodal, el modal Rústico queda abierto.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByText("Modificar Rústico")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Predio Rústico")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Segundo ESC: cierra el modal Rústico.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
