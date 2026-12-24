import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/actions/cobranza/multas-administrativas", () => ({
  searchMultasAdministrativasAction: vi.fn(),
}));

vi.mock(
  "@/app/dashboard/cobranza/multas-administrativas/multas-admin-modal",
  () => ({ default: () => null }),
);

import { searchMultasAdministrativasAction } from "@/actions/cobranza/multas-administrativas";
import MultasAdministrativasInPage from "./page";

const mockedSearch = vi.mocked(searchMultasAdministrativasAction);

describe("MultasAdministrativasInPage (ruta cobranza/multas-administrativas_in)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSearch.mockResolvedValue({
      success: true,
      data: [
        {
          codigo: "0200002",
          tipoContribuyente: "NATURAL",
          documento: "DNI",
          numDoc: "21461856",
          nombres: "JOSE GIL",
          paterno: "MEDRANO",
          materno: "CACERES",
          predios: "1 / 0",
          multaAdmin: "NO",
        },
      ],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
  });

  it("reutiliza el índice de multas administrativas con su búsqueda inicial", async () => {
    render(<MultasAdministrativasInPage />);

    await screen.findByText("0200002");

    expect(mockedSearch).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "C" }),
      1,
      10,
    );
    expect(screen.getByTestId("multas-administrativas-grid")).toBeTruthy();
    expect(screen.getByText("JOSE GIL MEDRANO CACERES")).toBeTruthy();
  });
});
