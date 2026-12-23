import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const paramsState = vi.hoisted(() => ({
  current: { slug: ["inconsistencia", "contribuyentes"] as string[] },
}));

vi.mock("next/navigation", () => ({
  useParams: () => paramsState.current,
}));

import DashboardFallbackPage, { titleFromSlug } from "./page";

describe("DashboardFallbackPage", () => {
  it("deriva el título del último segmento de la ruta", () => {
    expect(titleFromSlug("contribuyentes")).toBe("Contribuyentes");
    expect(titleFromSlug("inconsistencias-de-predios")).toBe(
      "Inconsistencias de predios",
    );
    expect(titleFromSlug(undefined)).toBe("Opción no implementada");
  });

  it("muestra la pantalla de opción no implementada", () => {
    paramsState.current = { slug: ["inconsistencia", "contribuyentes"] };

    render(<DashboardFallbackPage />);

    expect(
      screen.getByRole("heading", { name: "Contribuyentes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Esta opción aún no está implementada"),
    ).toBeInTheDocument();
  });
});
