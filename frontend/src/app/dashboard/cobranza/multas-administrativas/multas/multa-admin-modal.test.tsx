import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/actions/cobranza/multas-administrativas", () => ({
  getCombosMultaAdminAction: vi.fn(),
  getDetalleInfraccionAdminAction: vi.fn(),
  getDetalleMultaAdminAction: vi.fn(),
  getTiposInfraccionAdminAction: vi.fn(),
  getUitAdminAction: vi.fn(),
  grabarMultaAdminAction: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  getStoredUser: () => ({ username: "tester" }),
  getPcName: () => "PC-TEST",
  fetchPcName: async () => "PC-TEST",
}));

import {
  getCombosMultaAdminAction,
  getDetalleInfraccionAdminAction,
  getTiposInfraccionAdminAction,
  getUitAdminAction,
  grabarMultaAdminAction,
} from "@/actions/cobranza/multas-administrativas";
import MultaAdminModal from "./multa-admin-modal";

const mockedCombos = vi.mocked(getCombosMultaAdminAction);
const mockedTipos = vi.mocked(getTiposInfraccionAdminAction);
const mockedDetalleInf = vi.mocked(getDetalleInfraccionAdminAction);
const mockedUit = vi.mocked(getUitAdminAction);
const mockedGrabar = vi.mocked(grabarMultaAdminAction);

describe("MultaAdminModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedCombos.mockResolvedValue({
      success: true,
      data: {
        autoridades: [{ value: "1", label: "RENATO NEYRA CABRERA" }],
        estados: [
          { value: "2", label: "ACTIVO" },
          { value: "3", label: "ANULADO" },
        ],
        areas: [{ value: "02SAL", label: "02SAL - SALUBRIDAD" }],
      },
    });
    mockedTipos.mockResolvedValue({
      success: true,
      data: [{ value: "02SAL:1", label: "1 - SALUBRIDAD" }],
    });
    mockedDetalleInf.mockResolvedValue({
      success: true,
      data: [
        {
          value: "02SAL:1:101:2:1:5.00",
          label: "101 - CARECER DEL CARNET DE SANIDAD",
        },
      ],
    });
    mockedUit.mockResolvedValue({ success: true, data: 3950 });
    mockedGrabar.mockResolvedValue({ success: true, message: "ok" });
  });

  async function waitLoaded() {
    await screen.findByRole("option", { name: "RENATO NEYRA CABRERA" });
  }

  it("calculates the fine from UIT and infraccion factor and saves the regular flow", async () => {
    const onSaved = vi.fn();
    render(
      <MultaAdminModal
        codigo="0200002"
        idTipocontri="01"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );
    await waitLoaded();

    fireEvent.change(screen.getByLabelText("Autoridad Municipal"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Preimpreso"), {
      target: { value: "P-001" },
    });
    fireEvent.change(screen.getByLabelText("Estado"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Infracción (Área)"), {
      target: { value: "02SAL" },
    });
    await screen.findByRole("option", { name: "1 - SALUBRIDAD" });
    fireEvent.change(screen.getByLabelText("Tipo"), {
      target: { value: "02SAL:1" },
    });
    await screen.findByRole("option", {
      name: "101 - CARECER DEL CARNET DE SANIDAD",
    });
    fireEvent.change(screen.getByLabelText("Detalle"), {
      target: { value: "02SAL:1:101:2:1:5.00" },
    });

    // UIT 3950 * factor 5 / 100 * cantidad 1 = 197.50
    await waitFor(() => {
      expect(screen.getByDisplayValue("197.50")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Grabar/ }));

    await waitFor(() => {
      expect(mockedGrabar).toHaveBeenCalled();
    });
    expect(mockedGrabar).toHaveBeenCalledWith(
      expect.objectContaining({
        codigo: "0200002",
        codigoAutoridadMunicipal: "1",
        preimpreso: "P-001",
        estado: "2",
        codigoArea: "02SAL",
        codigoInfraccion: "02SAL:1:101:2:1:5.00",
        cantidad: 1,
        base: 3950,
        factor: 5,
        montoTotal: 197.5,
        esGuardiania: false,
        operador: "tester",
        estacion: "PC-TEST",
      }),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it("saves the guardiania flow with the special infraccion constants", async () => {
    render(
      <MultaAdminModal
        codigo="0200002"
        idTipocontri="01"
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    await waitLoaded();

    fireEvent.change(screen.getByLabelText("Autoridad Municipal"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Preimpreso"), {
      target: { value: "P-002" },
    });
    fireEvent.change(screen.getByLabelText("Estado"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByLabelText(/Guardianía/));
    fireEvent.click(screen.getByLabelText("Mototaxi"));
    fireEvent.change(screen.getByLabelText("Días Internados"), {
      target: { value: "3" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Grabar/ }));

    await waitFor(() => {
      expect(mockedGrabar).toHaveBeenCalled();
    });
    expect(mockedGrabar).toHaveBeenCalledWith(
      expect.objectContaining({
        esGuardiania: true,
        vehiculo: "M",
        diasInternado: 3,
        valorDia: 15,
        montoInternamiento: 45,
        base: 3,
        factor: 15,
        montoTotal: 45,
      }),
    );
  });
});
