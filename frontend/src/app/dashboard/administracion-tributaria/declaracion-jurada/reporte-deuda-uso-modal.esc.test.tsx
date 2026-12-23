import { describe, it, expect, vi, beforeEach } from "vitest";
import { useState, useEffect } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useModalStack, isTopModal } from "@/hooks/use-modal-topmost";
import ReporteDeudaUsoModal from "./reporte-deuda-uso-modal";

vi.mock("@/actions/administracion-tributaria/reporte-deuda-uso", () => ({
  getAniosReporteDeudaUsoAction: vi.fn(),
  getUsosReporteDeudaUsoAction: vi.fn(),
  searchReporteDeudaUsoAction: vi.fn(),
  exportReporteDeudaUsoAction: vi.fn(),
}));
vi.mock("../reporte-deuda-uso/export-excel", () => ({
  exportReporteDeudaUsoExcel: vi.fn(),
}));

import {
  getAniosReporteDeudaUsoAction,
  getUsosReporteDeudaUsoAction,
} from "@/actions/administracion-tributaria/reporte-deuda-uso";

const mockedAnios = vi.mocked(getAniosReporteDeudaUsoAction);
const mockedUsos = vi.mocked(getUsosReporteDeudaUsoAction);

/** Dummy modal pushed on top of the report modal. */
function TopModal({ onClose }: { onClose: () => void }) {
  const modalId = useModalStack(true);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopModal(modalId)) onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [modalId, onClose]);
  return <div data-testid="top-modal" />;
}

describe("ReporteDeudaUsoModal — ESC closes only the topmost modal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAnios.mockResolvedValue({ success: true, data: [] } as never);
    mockedUsos.mockResolvedValue({ success: true, data: [] } as never);
  });

  function Host({ onClose }: { onClose: () => void }) {
    const [showTop, setShowTop] = useState(false);
    return (
      <div>
        <button type="button" onClick={() => setShowTop(true)}>
          abrir encima
        </button>
        <ReporteDeudaUsoModal isOpen onClose={onClose} />
        {showTop && <TopModal onClose={() => setShowTop(false)} />}
      </div>
    );
  }

  it("first ESC closes the modal on top, never the report modal underneath; second ESC closes the report modal", async () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "abrir encima" }));
    await waitFor(() => expect(screen.getByTestId("top-modal")).toBeInTheDocument());

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByTestId("top-modal")).not.toBeInTheDocument(),
    );
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
