import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ReporteConstanciaExigibilidadPage from "./page";

vi.mock("@/actions/notificaciones/reporte-constancia-exigibilidad", () => ({
  searchConstanciaExigibilidadAction: vi.fn(),
}));

import { searchConstanciaExigibilidadAction } from "@/actions/notificaciones/reporte-constancia-exigibilidad";

const mockedSearch = vi.mocked(searchConstanciaExigibilidadAction);

function makeRows(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    nro: String(i + 1),
    titular: `Persona ${i + 1}`,
  }));
}

function paginationText(): string {
  return (
    screen.getByTestId("reporte-constancia-exigibilidad-pagination").textContent ??
    ""
  ).replace(/\s+/g, " ");
}

describe("ReporteConstanciaExigibilidadPage pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows 15 rows on the first page and moves to the next page", async () => {
    mockedSearch.mockResolvedValue({
      success: true,
      data: makeRows(16),
      total: 16,
    });

    render(<ReporteConstanciaExigibilidadPage />);

    await screen.findByText("Persona 1");
    expect(screen.getByText("Persona 15")).toBeTruthy();
    expect(screen.queryByText("Persona 16")).toBeNull();
    expect(paginationText()).toContain("Mostrando 1 – 15 de 16 resultados");

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await screen.findByText("Persona 16");
    expect(screen.queryByText("Persona 1")).toBeNull();
    expect(paginationText()).toContain("Mostrando 16 – 16 de 16 resultados");
  });

  it("disables previous on the first page and next on the last page", async () => {
    mockedSearch.mockResolvedValue({
      success: true,
      data: makeRows(30),
      total: 30,
    });

    render(<ReporteConstanciaExigibilidadPage />);
    await screen.findByText("Persona 1");

    const prev = screen.getByRole("button", { name: "Anterior" });
    expect(prev.hasAttribute("disabled")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await screen.findByText("Persona 30");

    const next = screen.getByRole("button", { name: "Siguiente" });
    expect(next.hasAttribute("disabled")).toBe(true);
  });

  it("does not render the paginator when there are 15 rows or fewer", async () => {
    mockedSearch.mockResolvedValue({
      success: true,
      data: makeRows(15),
      total: 15,
    });

    render(<ReporteConstanciaExigibilidadPage />);
    await screen.findByText("Persona 1");

    expect(
      screen.queryByTestId("reporte-constancia-exigibilidad-pagination"),
    ).toBeNull();
  });

  it("goes back to the first page on a new search", async () => {
    mockedSearch.mockResolvedValue({
      success: true,
      data: makeRows(16),
      total: 16,
    });

    render(<ReporteConstanciaExigibilidadPage />);
    await screen.findByText("Persona 1");

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await screen.findByText("Persona 16");

    fireEvent.click(screen.getByRole("button", { name: /Buscar/ }));

    await waitFor(() => {
      expect(screen.getByText("Persona 1")).toBeTruthy();
    });
    expect(paginationText()).toContain("Mostrando 1 – 15 de 16 resultados");
  });
});
