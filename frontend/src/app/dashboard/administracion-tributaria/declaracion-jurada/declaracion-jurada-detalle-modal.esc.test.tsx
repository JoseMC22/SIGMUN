import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DeclaracionJuradaDetalleModal from "./declaracion-jurada-detalle-modal";

vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getPeriodosAction: vi.fn(),
  getPeriodoDetalleAction: vi.fn(),
  getPrediosDJAction: vi.fn(),
  obtenerHojaResumenAction: vi.fn(),
  getCombosPredioAction: vi.fn(),
  searchViasAction: vi.fn(),
  guardarPredioAction: vi.fn(),
  getPredioPisosAction: vi.fn(),
  getPredioInstalacionesAction: vi.fn(),
  getPredioDocumentosAction: vi.fn(),
  getValorPisoAction: vi.fn(),
}));
vi.mock("@/actions/reportes-gerenciales/predios-uso", () => ({
  getTiposUsoAction: vi.fn(),
}));
vi.mock("@/actions/auth/auth", () => ({
  checkSessionAction: vi.fn(),
}));
vi.mock("@/lib/api", () => ({
  getStoredUser: vi.fn(() => ({ username: "OPERADOR1" })),
  getPcName: vi.fn(() => "PC-01"),
  fetchPcName: vi.fn(async () => "PC-01"),
}));

import {
  getPeriodosAction,
  getPeriodoDetalleAction,
  getPrediosDJAction,
  getCombosPredioAction,
  searchViasAction,
  getPredioPisosAction,
  getPredioInstalacionesAction,
  getPredioDocumentosAction,
} from "@/actions/administracion-tributaria/declaracion-jurada";
import { getTiposUsoAction } from "@/actions/reportes-gerenciales/predios-uso";
import { checkSessionAction } from "@/actions/auth/auth";

const mockedPeriodos = vi.mocked(getPeriodosAction);
const mockedDetalle = vi.mocked(getPeriodoDetalleAction);
const mockedPredios = vi.mocked(getPrediosDJAction);
const mockedCombos = vi.mocked(getCombosPredioAction);
const mockedSearchVias = vi.mocked(searchViasAction);
const mockedPisos = vi.mocked(getPredioPisosAction);
const mockedInstalaciones = vi.mocked(getPredioInstalacionesAction);
const mockedDocumentos = vi.mocked(getPredioDocumentosAction);
const mockedTiposUso = vi.mocked(getTiposUsoAction);
const mockedCheckSession = vi.mocked(checkSessionAction);

describe("DeclaracionJuradaDetalleModal + PrimeraInscripcionModal (Mantenimiento de Predio)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedPeriodos.mockResolvedValue({ success: true, data: [{ anno: "2026" }] });
    mockedDetalle.mockResolvedValue({ success: true, data: {} as never });
    mockedPredios.mockResolvedValue({ success: true, data: [] });
    mockedTiposUso.mockResolvedValue({ success: true, data: [] });
    mockedCombos.mockResolvedValue({
      success: true,
      data: {
        cmbUso: [], cmbTipPredio: [], cmbEstadoConst: [], cmbCondicion: [],
        cmbCondicionpredio: [], cmbInterior: [], cmbSituacionPredio: [],
        cmbTipoEdificio: [], cmbTipoIngreso: [], cmbTipoAgrupamiento: [],
        cmbTipoAdqui: [], cmbMotivoReg: [], cmbMotivoDec: [], cb_notaria: [],
        cb_motivodescargo: [], cb_limpieza: [], cb_barrido: [], cb_parque: [],
        cb_serenazgo: [], cb_tiponivel: [], cb_material: [], cb_estado: [],
        cb_clasifica: [], cb_unidad_medida: [], detalle_inst: [],
      },
    });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedPisos.mockResolvedValue({ success: true, data: [] });
    mockedInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
  });

  it("ESC con foco dentro de Mantenimiento de Predio cierra solo el hijo y no el padre", async () => {
    const onClose = vi.fn();
    render(
      <DeclaracionJuradaDetalleModal
        isOpen
        onClose={onClose}
        contribuyente={{
          codigo: "0279126",
          nombre: "GARCIA LOPEZ MARIA",
          documento: "12345678",
          domicilio: "AV SIEMPRE VIVA 100",
        }}
      />,
    );

    // Auto-selected year enables the "1ra. Inscripción" action.
    const btn = await screen.findByRole("button", { name: "1ra. Inscripción" });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText(/1ra\. Inscripción — Predio Nuevo/)).toBeInTheDocument();
    });
    // Combos loaded → modal no longer ignores ESC while loading.
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });

    // Real-browser path: the native keydown is dispatched on the focused element
    // (inside the child modal), outside testing-library's act() wrapper.
    const focused = document.activeElement as HTMLElement;
    focused.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    await waitFor(() => {
      expect(
        screen.queryByText(/1ra\. Inscripción — Predio Nuevo/),
      ).not.toBeInTheDocument();
    });
    // Parent "Declaración Jurada" modal must stay open.
    expect(onClose).not.toHaveBeenCalled();
  });
});
