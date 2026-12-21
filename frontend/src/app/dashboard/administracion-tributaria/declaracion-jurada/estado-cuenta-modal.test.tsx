import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import EstadoCuentaModal from "./estado-cuenta-modal";
import type { EstadoCuentaReciboRow } from "@/actions/administracion-tributaria/declaracion-jurada";

vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getEstadoCuentaFiltrosAction: vi.fn(),
  getEstadoCuentaRecibosAction: vi.fn(),
  generarLiquidacionDJAction: vi.fn(),
  getLiquidacionReporteAction: vi.fn(),
  getVerPagosAction: vi.fn(),
  getDeudaConsolidadoAction: vi.fn(),
  verificarCondicionFraccionamientoAction: vi.fn(),
  getDatosInicialesFraccionarAction: vi.fn(),
  eliminarAcogimientoAction: vi.fn(),
  getDetalleVTAction: vi.fn(),
}));

vi.mock("@/actions/administracion-tributaria/reporte-liquidacion", () => ({
  obtenerPlantillaReporteLiquidacionAction: vi.fn(),
}));
vi.mock("./reportes/Liquidacion/reporte-liquidacion", () => ({
  construirHtmlReporteLiquidacion: vi.fn(() => "<p>liquidacion</p>"),
}));
vi.mock("@/actions/administracion-tributaria/reporte-ver-pagos", () => ({
  obtenerPlantillaReporteVerPagosAction: vi.fn(),
}));
vi.mock("./reportes/VerPagos/reporte-ver-pagos", () => ({
  construirHtmlVerPagos: vi.fn(() => "<p>verpagos</p>"),
}));
vi.mock("@/actions/administracion-tributaria/reporte-deuda-consolidada", () => ({
  obtenerPlantillaReporteDeudaConsolidadaAction: vi.fn(),
}));
vi.mock("./reportes/DeudaConsolidada/reporte-deuda-consolidada", () => ({
  construirHtmlDeudaConsolidada: vi.fn(() => "<p>consolidada</p>"),
}));
vi.mock("./generar-deuda-modal", () => ({ default: () => null }));
vi.mock("./fraccionar-deuda-modal", () => ({ default: () => null }));
vi.mock("./ver-fraccionamientos-modal", () => ({ default: () => null }));
vi.mock("@/components/reportes/reporte-viewer-modal", () => ({ default: () => null }));
vi.mock("@/components/confirm-dialog", () => ({ default: () => null }));
vi.mock("@/lib/api", () => ({
  getStoredUser: vi.fn(() => ({ username: "tester" })),
}));

import {
  getEstadoCuentaFiltrosAction,
  getEstadoCuentaRecibosAction,
  generarLiquidacionDJAction,
  eliminarAcogimientoAction,
  getDetalleVTAction,
} from "@/actions/administracion-tributaria/declaracion-jurada";

const mockedFiltros = vi.mocked(getEstadoCuentaFiltrosAction);
const mockedRecibos = vi.mocked(getEstadoCuentaRecibosAction);
const mockedGenerarLiquidacion = vi.mocked(generarLiquidacionDJAction);
const mockedEliminarAcog = vi.mocked(eliminarAcogimientoAction);
const mockedDetalleVT = vi.mocked(getDetalleVTAction);

const recibo: EstadoCuentaReciboRow = {
  idrecibo: "10001",
  codigo: "000123",
  tipo: "1",
  anno: "2024",
  codPred: "P-01",
  anexo: "1",
  subAnexo: "0",
  detAnexo: "ANEXO UNO",
  tipoRec: "1",
  periodo: "01/2024",
  impInsol: 100,
  costoEmision: 5,
  impReaj: 10,
  interes: 2,
  desTipo: "PREDIAL",
  desCabecera: "PREDIO SAN MIGUEL",
  ubica: "EM",
  benefic: 0,
  total: 117,
  totPagado: 0,
};

const contribuyente = {
  codigo: "000123",
  nombre: "JUAN PEREZ",
  documento: "12345678",
  direccion: "AV SIEMPRE VIVA 100",
};

function renderModal() {
  return render(
    <EstadoCuentaModal
      isOpen
      onClose={() => {}}
      contribuyente={contribuyente}
    />,
  );
}

describe("EstadoCuentaModal — error de liquidación", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFiltros.mockResolvedValue({
      success: true,
      data: { periodos: [], anios: [], predios: [], vehiculos: [], fraccionamientos: [] },
    });
    mockedRecibos.mockResolvedValue({ success: true, data: [recibo] });
  });

  it("muestra el error de liquidación sin borrar el contenido de la tabla", async () => {
    mockedGenerarLiquidacion.mockResolvedValue({
      success: false,
      error: "No se pudo generar la liquidación.",
    });
    renderModal();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    await waitFor(() => expect(screen.getByText("PREDIAL")).toBeTruthy());
    expect(screen.getByText("PREDIO SAN MIGUEL")).toBeTruthy();

    const table = screen.getByRole("table");
    fireEvent.click(within(table).getAllByRole("checkbox")[0]);
    fireEvent.click(screen.getByRole("button", { name: "Generar Liquidación" }));

    await waitFor(() =>
      expect(screen.getByText("No se pudo generar la liquidación.")).toBeTruthy(),
    );
    // The grid keeps its previous content while the error is displayed.
    expect(screen.getByText("PREDIAL")).toBeTruthy();
    expect(screen.getByText("PREDIO SAN MIGUEL")).toBeTruthy();
  });
});

const vtRecibo: EstadoCuentaReciboRow = {
  ...recibo,
  idrecibo: "30001",
  ubica: "VT",
  desTipo: "VT NOTIFICADO",
  periodo: "03/2024",
};

describe("EstadoCuentaModal — Ver Detalle VT", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFiltros.mockResolvedValue({
      success: true,
      data: { periodos: [], anios: [], predios: [], vehiculos: [], fraccionamientos: [] },
    });
    mockedRecibos.mockResolvedValue({ success: true, data: [recibo, vtRecibo] });
  });

  async function loadGrid() {
    renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    await waitFor(() => expect(screen.getByText("VT NOTIFICADO")).toBeTruthy());
    return screen.getByRole("table");
  }

  it("sin selección muestra 'Seleccione al menos un registro!' y no llama al backend", async () => {
    await loadGrid();
    fireEvent.click(screen.getByRole("button", { name: "Ver Detalle VT" }));
    await waitFor(() =>
      expect(screen.getByText("Seleccione al menos un registro!")).toBeTruthy(),
    );
    expect(mockedDetalleVT).not.toHaveBeenCalled();
  });

  it("con un recibo que no es VT muestra 'Seleccione solo VT. Notificado!' sin abrir el modal", async () => {
    const table = await loadGrid();
    // checkbox[1] es la primera fila (ubica 'EM')
    fireEvent.click(within(table).getAllByRole("checkbox")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Ver Detalle VT" }));
    await waitFor(() =>
      expect(screen.getByText("Seleccione solo VT. Notificado!")).toBeTruthy(),
    );
    expect(mockedDetalleVT).not.toHaveBeenCalled();
  });

  it("con un recibo VT seleccionado abre el modal con el idrecibo del primer seleccionado", async () => {
    mockedDetalleVT.mockResolvedValue({
      success: true,
      data: {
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
      },
    });
    const table = await loadGrid();
    // checkbox[2] es la segunda fila — el VT Notificado (ubica 'VT')
    fireEvent.click(within(table).getAllByRole("checkbox")[2]);
    fireEvent.click(screen.getByRole("button", { name: "Ver Detalle VT" }));

    expect(mockedDetalleVT).toHaveBeenCalledWith("30001");
    await waitFor(() =>
      expect(screen.getByText("Detalle de Orden de Pago")).toBeTruthy(),
    );
  });
});

const acogimientoRecibo: EstadoCuentaReciboRow = {
  ...recibo,
  idrecibo: "20001",
  tipoRec: "00.46",
  desTipo: "ACOGIMIENTO",
  periodo: "02/2024",
};

describe("EstadoCuentaModal — Eliminar Acog.", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFiltros.mockResolvedValue({
      success: true,
      data: { periodos: [], anios: [], predios: [], vehiculos: [], fraccionamientos: [] },
    });
    mockedRecibos.mockResolvedValue({
      success: true,
      data: [recibo, acogimientoRecibo],
    });
  });

  async function loadGrid() {
    renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    await waitFor(() => expect(screen.getByText("ACOGIMIENTO")).toBeTruthy());
    return screen.getByRole("table");
  }

  it("sin selección muestra 'Seleccione al menos un registro!' y no llama al backend", async () => {
    await loadGrid();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Acog." }));
    await waitFor(() =>
      expect(screen.getByText("Seleccione al menos un registro!")).toBeTruthy(),
    );
    expect(mockedEliminarAcog).not.toHaveBeenCalled();
  });

  it("con un recibo que no es acogimiento muestra 'Seleccione solo Acogimientos!' sin eliminar", async () => {
    const table = await loadGrid();
    // checkbox[0] is select-all; checkbox[1] is the first row (tipoRec '1')
    fireEvent.click(within(table).getAllByRole("checkbox")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Acog." }));
    await waitFor(() =>
      expect(screen.getByText("Seleccione solo Acogimientos!")).toBeTruthy(),
    );
    expect(mockedEliminarAcog).not.toHaveBeenCalled();
  });

  it("elimina el acogimiento seleccionado, muestra el mensaje y recarga la grilla", async () => {
    mockedEliminarAcog.mockResolvedValue({
      success: true,
      message: "Se Eliminó correctamente el(los) Acogimiento(s).",
    });
    const table = await loadGrid();
    // checkbox[2] is the second row — the acogimiento (tipoRec '00.46')
    fireEvent.click(within(table).getAllByRole("checkbox")[2]);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Acog." }));

    await waitFor(() =>
      expect(
        screen.getByText("Se Eliminó correctamente el(los) Acogimiento(s)."),
      ).toBeTruthy(),
    );
    expect(mockedEliminarAcog).toHaveBeenCalledWith("20001");
    // legacy: grid.getStore().loadPage(currentPage) → re-query with last criterio
    await waitFor(() => expect(mockedRecibos).toHaveBeenCalledTimes(2));
  });

  it("muestra el error de permiso sin borrar la tabla", async () => {
    mockedEliminarAcog.mockResolvedValue({
      success: false,
      error: "No tienes Permiso para Eliminar Acogimientos (01.01.43).",
    });
    const table = await loadGrid();
    fireEvent.click(within(table).getAllByRole("checkbox")[2]);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar Acog." }));

    await waitFor(() =>
      expect(
        screen.getByText("No tienes Permiso para Eliminar Acogimientos (01.01.43)."),
      ).toBeTruthy(),
    );
    expect(screen.getByText("ACOGIMIENTO")).toBeTruthy();
  });
});
