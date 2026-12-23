import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NotImplementedScreen } from "./not-implemented-screen";

describe("NotImplementedScreen", () => {
  it("muestra el título, el aviso de no implementado y el enlace de vuelta", () => {
    render(<NotImplementedScreen title="Inconsistencias de Contribuyentes" />);

    expect(
      screen.getByRole("heading", {
        name: "Inconsistencias de Contribuyentes",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Esta opción aún no está implementada"),
    ).toBeInTheDocument();

    const link = screen.getByRole("link", { name: /volver al inicio/i });
    expect(link.getAttribute("href")).toBe("/dashboard");
  });

  it("muestra la descripción personalizada cuando se pasa", () => {
    render(
      <NotImplementedScreen
        title="Inconsistencias de Domicilio"
        description="La consulta todavía no está implementada."
      />,
    );

    expect(
      screen.getByText("La consulta todavía no está implementada."),
    ).toBeInTheDocument();
  });
});
