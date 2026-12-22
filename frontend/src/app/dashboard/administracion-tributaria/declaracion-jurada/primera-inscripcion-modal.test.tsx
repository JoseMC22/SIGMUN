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
