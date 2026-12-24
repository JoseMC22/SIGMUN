import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("./multas/multas-admin-client", () => ({
  default: ({ codigo }: { codigo: string }) => (
    <div data-testid="multas-admin-client">{codigo}</div>
  ),
}));

import MultasAdministrativasModal from "./multas-admin-modal";

describe("MultasAdministrativasModal", () => {
  it("renders the legacy modal chrome and the maintenance content", () => {
    const onClose = vi.fn();
    render(
      <MultasAdministrativasModal codigo="0200015" onClose={onClose} />,
    );

    expect(screen.getByText("Multas Administrativas")).toBeTruthy();
    expect(screen.getByTestId("multas-admin-client").textContent).toBe(
      "0200015",
    );

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
