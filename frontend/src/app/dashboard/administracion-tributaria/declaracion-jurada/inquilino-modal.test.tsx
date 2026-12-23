import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import InquilinoModal from "./inquilino-modal";
import {
  getInquilinoGridAction,
  crearInquilinoAction,
  getInquilinoModificarAction,
  grabarInquilinoAction,
  eliminarInquilinoAction,
  type InquilinoGridRow,
} from "@/actions/administracion-tributaria/declaracion-jurada";

// Mock server actions so the modal's effects resolve without network.
vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getInquilinoGridAction: vi.fn(),
  crearInquilinoAction: vi.fn(),
  getInquilinoModificarAction: vi.fn(),
  grabarInquilinoAction: vi.fn(),
  eliminarInquilinoAction: vi.fn(),
}));

const mockedGrid = vi.mocked(getInquilinoGridAction);
const mockedCrear = vi.mocked(crearInquilinoAction);
const mockedModificar = vi.mocked(getInquilinoModificarAction);
const mockedGrabar = vi.mocked(grabarInquilinoAction);
const mockedEliminar = vi.mocked(eliminarInquilinoAction);

const ROWS: InquilinoGridRow[] = [
  {
    idx: "201",
    codigo: "00125",
    nombre: "INQUILINO UNO SAC",
    areaConstruida: "120.50",
    estado: "1",
    desde: "01",
    hasta: "12",
  },
  {
    idx: "202",
    codigo: "00126",
    nombre: "INQUILINO DOS SA",
    areaConstruida: "80.25",
    estado: "0",
    desde: "03",
    hasta: "07",
  },
];

const MODIFICAR_DATA = {
  idx: "201",
  codigo: "00125",
  nombre: "INQUILINO UNO SAC",
  areaConstruida: "120.50",
  desde: "01",
  hasta: "12",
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

// Selecciona la primera fila (activa) y abre el submodal de edición.
async function abrirSubmodalEdicion() {
  fireEvent.click(screen.getByText("INQUILINO UNO SAC"));
  fireEvent.click(screen.getByRole("button", { name: "Modificar" }));
  await waitFor(() => {
    expect(screen.getByText("Modificar Inquilino")).toBeInTheDocument();
  });
}

describe("InquilinoModal - grilla y selección", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Inquilino Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
  });

  it("carga la grilla al abrir, muestra las columnas, permite seleccionar una fila y cierra con Cerrar", async () => {
    const onClose = vi.fn();
    render(<InquilinoModal {...baseProps} onClose={onClose} />);

    // La grilla se pide con las 5 claves del predio.
    expect(mockedGrid).toHaveBeenCalledWith({
      codigo: "0279126",
      anno: "2026",
      codPred: "P01",
      anexo: "1",
      subAnexo: "0",
    });

    await screen.findByText("INQUILINO UNO SAC");
    expect(screen.getByText("INQUILINO DOS SA")).toBeInTheDocument();
    expect(screen.getByText("Determinación inquilino")).toBeInTheDocument();

    // Números formateados a 2 decimales.
    expect(screen.getByText("120.50")).toBeInTheDocument();
    expect(screen.getByText("80.25")).toBeInTheDocument();

    // La fila con estado "0" se muestra atenuada.
    const filaCancelada = screen.getByText("INQUILINO DOS SA").closest("tr");
    expect((filaCancelada as HTMLElement).className).toContain("text-slate-400");

    // Selección de una sola fila (highlight).
    const fila = screen.getByText("INQUILINO UNO SAC").closest("tr");
    expect(fila).toBeTruthy();
    fireEvent.click(fila as HTMLElement);
    expect((fila as HTMLElement).className).toContain("bg-sat-cyan/10");

    // Cerrar cierra el modal.
    fireEvent.click(screen.getByText("Cerrar"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("muestra el mensaje vacío cuando no hay inquilinos y el banner de error no borra la grilla", async () => {
    mockedGrid.mockResolvedValue({ success: true, data: [] });
    const { unmount } = render(<InquilinoModal {...baseProps} />);
    expect(await screen.findByText("Sin inquilinos registrados")).toBeInTheDocument();
    unmount();

    // Un error de recarga muestra el banner role="alert" sin limpiar las filas previas.
    mockedGrid
      .mockResolvedValueOnce({ success: true, data: ROWS })
      .mockResolvedValueOnce({ success: false, error: "Error de SP" });
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");
    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sí" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Error de SP");
    expect(screen.getByText("INQUILINO UNO SAC")).toBeInTheDocument();
  });

  it("Agregar pide confirmación, llama crearInquilinoAction y recarga la grilla", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");

    fireEvent.click(screen.getByRole("button", { name: "Agregar" }));
    expect(
      await screen.findByText("Se ingresara un nuevo inquilino, Seguro de Continuar?"),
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

describe("InquilinoModal - Modificar (submodal de edición)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Inquilino Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
  });

  it("sin fila seleccionada muestra 'Seleccione el Predio' y no abre el submodal", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");

    fireEvent.click(screen.getByRole("button", { name: "Modificar" }));
    expect(await screen.findByText("Seleccione el Predio")).toBeInTheDocument();
    expect(mockedModificar).not.toHaveBeenCalled();
  });

  it("con una fila eliminada (estado '0') muestra 'El registro se encuentra eliminado'", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO DOS SA");

    fireEvent.click(screen.getByText("INQUILINO DOS SA"));
    fireEvent.click(screen.getByRole("button", { name: "Modificar" }));
    expect(await screen.findByText("El registro se encuentra eliminado")).toBeInTheDocument();
    expect(mockedModificar).not.toHaveBeenCalled();
  });

  it("submodal precargado, validaciones y Grabar con éxito", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");
    await abrirSubmodalEdicion();

    // La carga del submodal pide los datos del idx seleccionado.
    expect(mockedModificar).toHaveBeenCalledWith("201");

    // Campos precargados con la fila actual.
    const inpNombre = screen.getByLabelText("Nombre") as HTMLInputElement;
    const inpCodigo = screen.getByLabelText("Codigo") as HTMLInputElement;
    const inpArea = screen.getByLabelText("Area construida") as HTMLInputElement;
    const inpDesde = screen.getByLabelText("Desde") as HTMLInputElement;
    const inpHasta = screen.getByLabelText("Hasta") as HTMLInputElement;
    expect(inpNombre.value).toBe("INQUILINO UNO SAC");
    expect(inpNombre.readOnly).toBe(true);
    expect(inpCodigo.value).toBe("00125");
    expect(inpArea.value).toBe("120.50");
    expect(inpDesde.value).toBe("01");
    expect(inpDesde.maxLength).toBe(2);
    expect(inpHasta.value).toBe("12");
    expect(inpHasta.maxLength).toBe(2);

    // Grabar sin código muestra el aviso y no llama a grabarInquilinoAction.
    fireEvent.change(inpCodigo, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    expect(await screen.findByText("Ingrese el inquilino")).toBeInTheDocument();
    expect(mockedGrabar).not.toHaveBeenCalled();

    // Grabar sin área construida muestra el aviso de área.
    fireEvent.change(inpCodigo, { target: { value: "00125" } });
    fireEvent.change(inpArea, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    expect(await screen.findByText("Ingrese el area construida")).toBeInTheDocument();
    expect(mockedGrabar).not.toHaveBeenCalled();

    // Grabar con datos válidos: llama a grabarInquilinoAction, muestra el mensaje
    // del SP en el banner del padre, cierra el submodal y recarga la grilla.
    fireEvent.change(inpArea, { target: { value: "125.75" } });
    fireEvent.click(screen.getByRole("button", { name: "Grabar" }));
    await waitFor(() => {
      expect(mockedGrabar).toHaveBeenCalledWith({
        idx: "201",
        txtcodigoin: "00125",
        txtareain: "125.75",
        txtdesde: "01",
        txthasta: "12",
      });
    });
    expect(await screen.findByText("Inquilino Actualizado Correctamente")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Modificar Inquilino")).not.toBeInTheDocument();
    });
    await waitFor(() => expect(mockedGrid).toHaveBeenCalledTimes(2));
  });
});

describe("InquilinoModal - Eliminar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Inquilino Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
  });

  it("sin selección muestra 'Seleccione el terreno' y no llama a eliminar", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");

    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Seleccione el terreno")).toBeInTheDocument();
    expect(mockedEliminar).not.toHaveBeenCalled();
  });

  it("con una fila eliminada (estado '0') muestra 'El registro se encuentra eliminado'", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO DOS SA");

    fireEvent.click(screen.getByText("INQUILINO DOS SA"));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("El registro se encuentra eliminado")).toBeInTheDocument();
    expect(mockedEliminar).not.toHaveBeenCalled();
  });

  it("con una fila activa confirma y elimina, recargando la grilla", async () => {
    render(<InquilinoModal {...baseProps} />);
    await screen.findByText("INQUILINO UNO SAC");

    fireEvent.click(screen.getByText("INQUILINO UNO SAC"));
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(
      await screen.findByText("Se eliminara la inquilino, Seguro de Continuar?"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    await waitFor(() => expect(mockedEliminar).toHaveBeenCalledWith("201"));
    await waitFor(() => expect(mockedGrid).toHaveBeenCalledTimes(2));
  });
});

describe("InquilinoModal - ESC cierra solo el modal tope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGrid.mockResolvedValue({ success: true, data: ROWS });
    mockedCrear.mockResolvedValue({ success: true });
    mockedModificar.mockResolvedValue({ success: true, data: MODIFICAR_DATA });
    mockedGrabar.mockResolvedValue({
      success: true,
      data: { mensaje: "Inquilino Actualizado Correctamente" },
    });
    mockedEliminar.mockResolvedValue({ success: true });
  });

  it("con el submodal abierto, un ESC cierra solo el submodal; el segundo cierra el modal Inquilinos", async () => {
    const onClose = vi.fn();
    render(<InquilinoModal {...baseProps} onClose={onClose} />);
    await screen.findByText("INQUILINO UNO SAC");
    await abrirSubmodalEdicion();

    // Primer ESC: cierra SOLO el submodal, el modal Inquilinos queda abierto.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByText("Modificar Inquilino")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Determinación inquilino")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Segundo ESC: cierra el modal Inquilinos.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
