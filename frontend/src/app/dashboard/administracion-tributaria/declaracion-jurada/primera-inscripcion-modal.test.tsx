import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect, useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useModalStack, isTopModal } from "@/hooks/use-modal-topmost";
import PrimeraInscripcionModal from "./primera-inscripcion-modal";
import type { PredioCombosData } from "@/actions/administracion-tributaria/declaracion-jurada";

// Mock server actions so the component's effects resolve without network.
vi.mock("@/actions/administracion-tributaria/declaracion-jurada", () => ({
  getCombosPredioAction: vi.fn(),
  searchViasAction: vi.fn(),
  guardarPredioAction: vi.fn(),
  getPredioPisosAction: vi.fn(),
  getPredioInstalacionesAction: vi.fn(),
  getPredioDocumentosAction: vi.fn(),
  getPredioDataAction: vi.fn(),
  getValorPisoAction: vi.fn(),
  getRusticoGridAction: vi.fn(),
  crearRusticoAction: vi.fn(),
  getRusticoModificarAction: vi.fn(),
  grabarRusticoAction: vi.fn(),
  eliminarRusticoAction: vi.fn(),
  getRusticoArancelAction: vi.fn(),
  getInquilinoGridAction: vi.fn(),
  crearInquilinoAction: vi.fn(),
  getInquilinoModificarAction: vi.fn(),
  grabarInquilinoAction: vi.fn(),
  eliminarInquilinoAction: vi.fn(),
}));

vi.mock("@/actions/auth/auth", () => ({
  checkSessionAction: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  getStoredUser: vi.fn(),
}));

import {
  getCombosPredioAction,
  searchViasAction,
  guardarPredioAction,
  getPredioPisosAction,
  getPredioInstalacionesAction,
  getPredioDocumentosAction,
  getPredioDataAction,
  getValorPisoAction,
  getRusticoGridAction,
  crearRusticoAction,
  getRusticoModificarAction,
  grabarRusticoAction,
  eliminarRusticoAction,
  getRusticoArancelAction,
  getInquilinoGridAction,
  crearInquilinoAction,
  getInquilinoModificarAction,
  grabarInquilinoAction,
  eliminarInquilinoAction,
} from "@/actions/administracion-tributaria/declaracion-jurada";
import { checkSessionAction } from "@/actions/auth/auth";
import { getStoredUser } from "@/lib/api";

const mockedGetCombos = vi.mocked(getCombosPredioAction);
const mockedSearchVias = vi.mocked(searchViasAction);
const mockedGuardarPredio = vi.mocked(guardarPredioAction);
const mockedGetPredioPisos = vi.mocked(getPredioPisosAction);
const mockedGetPredioInstalaciones = vi.mocked(getPredioInstalacionesAction);
const mockedGetPredioDocumentos = vi.mocked(getPredioDocumentosAction);
const mockedGetPredioData = vi.mocked(getPredioDataAction);
const mockedGetValorPiso = vi.mocked(getValorPisoAction);
const mockedGetRusticoGrid = vi.mocked(getRusticoGridAction);
const mockedCrearRustico = vi.mocked(crearRusticoAction);
const mockedGetRusticoModificar = vi.mocked(getRusticoModificarAction);
const mockedGrabarRustico = vi.mocked(grabarRusticoAction);
const mockedEliminarRustico = vi.mocked(eliminarRusticoAction);
const mockedGetRusticoArancel = vi.mocked(getRusticoArancelAction);
const mockedGetInquilinoGrid = vi.mocked(getInquilinoGridAction);
const mockedCrearInquilino = vi.mocked(crearInquilinoAction);
const mockedGetInquilinoModificar = vi.mocked(getInquilinoModificarAction);
const mockedGrabarInquilino = vi.mocked(grabarInquilinoAction);
const mockedEliminarInquilino = vi.mocked(eliminarInquilinoAction);
const mockedCheckSession = vi.mocked(checkSessionAction);
const mockedGetStoredUser = vi.mocked(getStoredUser);

const mockCombos: PredioCombosData = {
  cmbUso: [],
  cmbTipPredio: [],
  cmbEstadoConst: [],
  cmbCondicion: [],
  cmbCondicionpredio: [],
  cmbInterior: [],
  cmbSituacionPredio: [],
  cmbTipoEdificio: [],
  cmbTipoIngreso: [],
  cmbTipoAgrupamiento: [],
  cmbTipoAdqui: [],
  cmbMotivoReg: [],
  cmbMotivoDec: [],
  cb_notaria: [],
  cb_motivodescargo: [],
  cb_limpieza: [],
  cb_barrido: [],
  cb_parque: [],
  cb_serenazgo: [],
  cb_tiponivel: [],
  cb_material: [],
  cb_estado: [],
  cb_clasifica: [],
  cb_unidad_medida: [],
  detalle_inst: [],
};

const defaultProps = {
  isOpen: true,
  onClose: vi.fn(),
  codigoContribuyente: "0279126",
  razonSocial: "GARCIA LOPEZ MARIA",
  annoSeleccionado: "2026",
};

describe("PrimeraInscripcionModal - ESC closes only the topmost modal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({ success: true, data: {} as any });
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
  });

  it("does not render when isOpen is false", () => {
    render(<PrimeraInscripcionModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText(/1ra\. Inscripción/)).not.toBeInTheDocument();
  });

  it("closes ONLY the topmost child modal on the first ESC, then the parent on the second ESC", async () => {
    const onClose = vi.fn();
    render(<PrimeraInscripcionModal {...defaultProps} onClose={onClose} />);

    // Combos load → the Vía "Buscar" button appears.
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });

    // Open the child ViaBusquedaModal (it pushes itself on top of the stack).
    fireEvent.click(screen.getByRole("button", { name: /Buscar/ }));

    await waitFor(() => {
      expect(screen.getByText("Búsqueda de Vías")).toBeInTheDocument();
    });
    // Parent modal is still open behind the child.
    expect(screen.getByText(/1ra\. Inscripción/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // First ESC must close ONLY the child (topmost). The parent must stay open.
    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByText("Búsqueda de Vías")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/1ra\. Inscripción/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Second ESC closes the parent.
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});

function ParentHost({
  onParentClose,
  onChildClose,
}: {
  onParentClose: () => void;
  onChildClose: () => void;
}) {
  const parentId = useModalStack(true);
  const [openChild, setOpenChild] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopModal(parentId)) onParentClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [parentId, onParentClose]);
  return (
    <div>
      <button type="button" onClick={() => setOpenChild(true)}>
        abrir predio
      </button>
      {openChild && (
        <PrimeraInscripcionModal
          {...defaultProps}
          isOpen
          onClose={onChildClose}
          tipoMov="E"
        />
      )}
    </div>
  );
}

describe("PrimeraInscripcionModal - ESC pressed while focus is inside the child modal (nested parent)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({ success: true, data: {} as any });
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
  });

  it("closes only the child modal and keeps the parent open", async () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    render(<ParentHost onParentClose={parentClose} onChildClose={childClose} />);

    fireEvent.click(screen.getByRole("button", { name: "abrir predio" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });

    // The modal focuses its root div on open; ESC is pressed while focus is inside it.
    const focused = document.activeElement as HTMLElement;
    expect(focused).toBeTruthy();
    fireEvent.keyDown(focused, { key: "Escape" });

    await waitFor(() => {
      expect(childClose).toHaveBeenCalled();
    });
    expect(parentClose).not.toHaveBeenCalled();
  });
});

describe("PrimeraInscripcionModal - resumen del predio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({ success: true, data: {} as any });
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
  });

  it("Vía y C. Vía aparecen solo una vez (en la pestaña Ubicación de Predio), no en el resumen superior", async () => {
    render(<PrimeraInscripcionModal {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });
    expect(screen.getAllByText("Vía")).toHaveLength(1);
    expect(screen.getAllByText("C. Vía")).toHaveLength(1);
    expect(screen.queryByText("C. Via")).not.toBeInTheDocument();
  });

  it("en modo Mantenimiento (E) los inputs de arbitrios muestran los montos del predio", async () => {
    const data = new Proxy(
      {
        codPred: "P01",
        anexo: "1",
        subAnexo: "0",
        txtBarrido: "12.50",
        txtRecoleccion: "8.00",
        txtParques: "0.00",
        txtSerenazgo: "3.25",
      } as Record<string, unknown>,
      {
        get: (target, key) =>
          key in target ? target[key as string] : "",
      },
    );
    mockedGetPredioData.mockResolvedValue({ success: true, data: data as never });

    render(
      <PrimeraInscripcionModal
        {...defaultProps}
        tipoMov="E"
        codPred="P01"
        anexo="1"
        subAnexo="0"
      />,
    );

    const valueOfLabel = (label: string) =>
      (screen.getByText(label).parentElement?.querySelector("input") as HTMLInputElement | null)?.value;
    await waitFor(() => {
      expect(valueOfLabel("Barrido")).toBe("12.50");
    });
    expect(valueOfLabel("Recolección")).toBe("8.00");
    expect(valueOfLabel("Parques")).toBe("0.00");
    expect(valueOfLabel("Serenazgo")).toBe("3.25");
  });
});

describe("PrimeraInscripcionModal - Grabar Datos (payload de guardar)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({
      success: true,
      data: { mensaje: "OK", codigo: "0279126", codPred: "P01", anexo: "1", subAnexo: "0" },
    } as any);
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
  });

  it("en modo Mantenimiento (E) envía las claves del predio actual y los selects de adquisición/motivo", async () => {
    const data = new Proxy(
      {
        codPred: "P01",
        anexo: "1",
        subAnexo: "0",
        txtVia: "AV TEST",
        cmbUso: "01",
        txtObservacionPredio: "OBSERVACION VALIDA DEL PREDIO",
        cmbEstadoConst: "01",
        cmbCondicion: "01",
        cmbCondicionpredio: "01",
        txtAreaTerreno: "100",
        txtAreaComun: "5",
        txtPorcenPropiedad: "50",
        txtPorcenConstruccion: "100",
        cb_parque: "01",
        cmbTipoAdqui: "05",
        cmbMotivoReg: "02",
        cmbMotivoDec: "03",
      } as Record<string, unknown>,
      {
        get: (target, key) => (key in target ? target[key as string] : ""),
      },
    );
    mockedGetPredioData.mockResolvedValue({ success: true, data: data as never });

    render(
      <PrimeraInscripcionModal
        {...defaultProps}
        tipoMov="E"
        codPred="P01"
        anexo="1"
        subAnexo="0"
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Grabar Datos" })).toBeInTheDocument();
    });
    // Wait for edit-mode data load to fill required validation fields.
    await waitFor(() => {
      expect(screen.getByDisplayValue("AV TEST")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Grabar Datos" }));

    await waitFor(() => {
      expect(mockedGuardarPredio).toHaveBeenCalledTimes(1);
    });
    expect(mockedGuardarPredio).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_mov: "E",
        codigo: "0279126",
        anno: "2026",
        hd_codigo: "0279126",
        hd_idanexo: "P01",
        hd_anexo: "1",
        hd_subanexo: "0",
        cmbTipoAdqui: "05",
        cmbMotivoReg: "02",
        cmbMotivoDec: "03",
      }),
    );
  });
});

describe("PrimeraInscripcionModal - botón Rusticos (modal Rústico)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({ success: true, data: {} as any });
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
    mockedGetRusticoGrid.mockResolvedValue({ success: true, data: [] });
    mockedCrearRustico.mockResolvedValue({ success: true });
    mockedGetRusticoModificar.mockResolvedValue({
      success: true,
      data: {
        clasificaciones: [],
        categorias: [],
        actual: { idx: "", idArancel: "", idCategoria: "", arancel: "", hectareas: "", valuo: "" },
      },
    });
    mockedGrabarRustico.mockResolvedValue({ success: true, data: { mensaje: "" } });
    mockedEliminarRustico.mockResolvedValue({ success: true });
    mockedGetRusticoArancel.mockResolvedValue({ success: true, data: { arancel: "" } });
  });

  it("en modo nuevo (sin codPred) muestra el aviso y no abre el modal Rústico", async () => {
    render(<PrimeraInscripcionModal {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Rusticos" }));

    expect(
      await screen.findByText("Debe registrar el predio antes de ingresar caracteristicas de PR!"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Predio Rústico")).not.toBeInTheDocument();
    expect(mockedGetRusticoGrid).not.toHaveBeenCalled();
  });

  it("en modo Mantenimiento (E) con predio cargado abre el modal Rústico", async () => {
    const data = new Proxy(
      {
        codPred: "P01",
        anexo: "1",
        subAnexo: "0",
      } as Record<string, unknown>,
      {
        get: (target, key) => (key in target ? target[key as string] : ""),
      },
    );
    mockedGetPredioData.mockResolvedValue({ success: true, data: data as never });

    render(
      <PrimeraInscripcionModal
        {...defaultProps}
        tipoMov="E"
        codPred="P01"
        anexo="1"
        subAnexo="0"
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Grabar Datos" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Rusticos" }));

    expect(await screen.findByText("Predio Rústico")).toBeInTheDocument();
    expect(mockedGetRusticoGrid).toHaveBeenCalledWith({
      codigo: "0279126",
      anno: "2026",
      codPred: "P01",
      anexo: "1",
      subAnexo: "0",
    });
  });
});

describe("PrimeraInscripcionModal - botón Inquilinos (modal Inquilino)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetStoredUser.mockReturnValue({ username: "OPERADOR1" } as any);
    mockedCheckSession.mockResolvedValue({ authenticated: true, user: null, hostname: "PC-01" });
    mockedGetCombos.mockResolvedValue({ success: true, data: mockCombos });
    mockedSearchVias.mockResolvedValue({ success: true, data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 });
    mockedGuardarPredio.mockResolvedValue({ success: true, data: {} as any });
    mockedGetPredioPisos.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioInstalaciones.mockResolvedValue({ success: true, data: [] });
    mockedGetPredioDocumentos.mockResolvedValue({ success: true, data: [] });
    mockedGetValorPiso.mockResolvedValue({ success: true, data: null } as any);
    mockedGetRusticoGrid.mockResolvedValue({ success: true, data: [] });
    mockedCrearRustico.mockResolvedValue({ success: true });
    mockedGetRusticoModificar.mockResolvedValue({
      success: true,
      data: {
        clasificaciones: [],
        categorias: [],
        actual: { idx: "", idArancel: "", idCategoria: "", arancel: "", hectareas: "", valuo: "" },
      },
    });
    mockedGrabarRustico.mockResolvedValue({ success: true, data: { mensaje: "" } });
    mockedEliminarRustico.mockResolvedValue({ success: true });
    mockedGetRusticoArancel.mockResolvedValue({ success: true, data: { arancel: "" } });
    mockedGetInquilinoGrid.mockResolvedValue({ success: true, data: [] });
    mockedCrearInquilino.mockResolvedValue({ success: true });
    mockedGetInquilinoModificar.mockResolvedValue({
      success: true,
      data: { idx: "", codigo: "", nombre: "", areaConstruida: "", desde: "", hasta: "" },
    });
    mockedGrabarInquilino.mockResolvedValue({ success: true, data: { mensaje: "" } });
    mockedEliminarInquilino.mockResolvedValue({ success: true });
  });

  it("en modo nuevo (sin codPred) muestra el aviso y no abre el modal Inquilinos", async () => {
    render(<PrimeraInscripcionModal {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Buscar/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Inquilinos" }));

    expect(
      await screen.findByText("Debe registrar el predio antes de registrar inquilinos!"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Determinación inquilino")).not.toBeInTheDocument();
    expect(mockedGetInquilinoGrid).not.toHaveBeenCalled();
  });

  it("en modo Mantenimiento (E) con predio cargado abre el modal Inquilinos", async () => {
    const data = new Proxy(
      {
        codPred: "P01",
        anexo: "1",
        subAnexo: "0",
      } as Record<string, unknown>,
      {
        get: (target, key) => (key in target ? target[key as string] : ""),
      },
    );
    mockedGetPredioData.mockResolvedValue({ success: true, data: data as never });

    render(
      <PrimeraInscripcionModal
        {...defaultProps}
        tipoMov="E"
        codPred="P01"
        anexo="1"
        subAnexo="0"
      />,
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Grabar Datos" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Inquilinos" }));

    // El modal Inquilinos abre con su título y legend; el grid se pide con las
    // 5 claves del predio cargado.
    expect(await screen.findByText("Determinación inquilino")).toBeInTheDocument();
    expect(screen.getAllByText("Inquilinos").length).toBeGreaterThanOrEqual(2);
    expect(mockedGetInquilinoGrid).toHaveBeenCalledWith({
      codigo: "0279126",
      anno: "2026",
      codPred: "P01",
      anexo: "1",
      subAnexo: "0",
    });
  });
});
