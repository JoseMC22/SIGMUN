import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import MultasAdministrativasContribuyentePage from "./page";

describe("MultasAdministrativasContribuyentePage", () => {
  it("muestra el aviso de opcion no implementada", () => {
    render(<MultasAdministrativasContribuyentePage />);

    expect(
      screen.getByRole("heading", { name: "Multas Administrativas" }),
    ).toBeTruthy();
    expect(
      screen.getByText("Esta opción aún no está implementada"),
    ).toBeTruthy();
  });
});
