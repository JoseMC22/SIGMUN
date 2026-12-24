import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

vi.mock("@/actions/cobranza/multas-administrativas", () => ({
  searchMultasAdministrativasAction: vi.fn(),
}));

vi.mock("./multas-admin-modal", () => ({
  default: ({ codigo }: { codigo: string }) => (
    <div data-testid="multas-admin-modal">{codigo}</div>
  ),
}));

vi.mock(
  "@/app/dashboard/administracion-tributaria/declaracion-jurada/contribuyente-modal",
  () => ({
    default: ({
      isOpen,
      codigoInicial,
    }: {
      isOpen: boolean;
      codigoInicial?: string;
    }) =>
      isOpen ? (
        <div data-testid="contribuyente-modal">{codigoInicial}</div>
      ) : null,
  }),
);

import { searchMultasAdministrativasAction } from "@/actions/cobranza/multas-administrativas";
import type { MultasAdministrativasRow } from "@/actions/cobranza/multas-administrativas";
import MultasAdministrativasPage from "./page";

const mockedSearch = vi.mocked(searchMultasAdministrativasAction);

const mockRows: MultasAdministrativasRow[] = [
  {
    codigo: "0200002",
    tipoContribuyente: "NATURAL",
    documento: "DNI",
    numDoc: "21461856",
    nombres: "JOSE GIL",
    paterno: "MEDRANO",
    materno: "CACERES",
    predios: "1 / 0",
    multaAdmin: "SI",
  },
  {
    codigo: "0200015",
    tipoContribuyente: "JURIDICA",
    documento: "RUC",
    numDoc: "20123456789",
    nombres: "SOCIEDAD DE BENEFICENCIA",
    paterno: "",
    materno: "",
    predios: "0 / 2",
    multaAdmin: "NO",
  },
];

function okResponse(overrides: Partial<Awaited<ReturnType<typeof searchMultasAdministrativasAction>>> = {}) {
  return {
    success: true as const,
    data: mockRows,
    total: 2,
    page: 1,
    pageSize: 10,
    totalPages: 1,
    ...overrides,
  };
}

describe("MultasAdministrativasPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSearch.mockResolvedValue(okResponse());
  });

  it("loads the first page on mount and renders the legacy columns", async () => {
    render(<MultasAdministrativasPage />);

    await screen.findByText("0200002");

    expect(mockedSearch).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "C" }),
      1,
      10,
    );

    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers).toEqual([
      "#",
      "Código",
      "Tipo Contribuyente",
      "Tipo Documento",
      "N° documento",
      "Apellidos Nombres/Razón Social",
      "Predios",
      "Multa Admin",
      "Acciones",
    ]);

    expect(screen.getByText("JOSE GIL MEDRANO CACERES")).toBeTruthy();
    expect(screen.getByText("SOCIEDAD DE BENEFICENCIA")).toBeTruthy();
    expect(screen.getByText("1 / 0")).toBeTruthy();
    expect(screen.getByText("SI")).toBeTruthy();

    const fila = screen.getByText("0200002").closest("tr");
    expect(within(fila as HTMLElement).getByText("DNI")).toBeTruthy();
    expect(within(fila as HTMLElement).getByText("21461856")).toBeTruthy();
  });

  it("shows the two legacy action icons: multas administrativas and editar contribuyente", async () => {
    render(<MultasAdministrativasPage />);
    await screen.findByText("0200002");

    const fila = screen.getByText("0200002").closest("tr") as HTMLElement;

    const multasBtn = within(fila).getByRole("button", {
      name: "Multas administrativas de 0200002",
    });
    fireEvent.click(multasBtn);
    expect(screen.getByTestId("multas-admin-modal").textContent).toContain(
      "0200002",
    );

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Editar contribuyente 0200002",
      }),
    );

    expect(screen.getByTestId("contribuyente-modal").textContent).toContain(
      "0200002",
    );
  });

  it("paginates 10 rows per page and requests the next page", async () => {
    mockedSearch.mockResolvedValue(
      okResponse({ total: 25, totalPages: 3 }),
    );

    render(<MultasAdministrativasPage />);
    await screen.findByText("0200002");

    const pagination = screen.getByTestId("multas-administrativas-pagination");
    expect(pagination.textContent?.replace(/\s+/g, " ")).toContain(
      "Mostrando 1 – 10 de 25 resultados",
    );

    mockedSearch.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() => {
      expect(mockedSearch).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: "C" }),
        2,
        10,
      );
    });
  });

  it("switches the criterion to Razón Social and sends tipo R with razon", async () => {
    render(<MultasAdministrativasPage />);
    await screen.findByText("0200002");

    fireEvent.change(screen.getByLabelText("Tipo Búsqueda"), {
      target: { value: "R" },
    });

    expect(screen.queryByLabelText("Código")).toBeNull();
    fireEvent.change(screen.getByLabelText("Razón Social"), {
      target: { value: "sociedad" },
    });

    mockedSearch.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    await waitFor(() => {
      expect(mockedSearch).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: "R", razon: "SOCIEDAD" }),
        1,
        10,
      );
    });
  });

  it("pads the Código to 7 digits before searching", async () => {
    render(<MultasAdministrativasPage />);
    await screen.findByText("0200002");

    fireEvent.change(screen.getByLabelText("Código"), {
      target: { value: "200002" },
    });

    mockedSearch.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    await waitFor(() => {
      expect(mockedSearch).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: "C", codigo: "0200002" }),
        1,
        10,
      );
    });
  });

  it("shows the empty state when there are no results", async () => {
    mockedSearch.mockResolvedValue(
      okResponse({ data: [], total: 0, totalPages: 0 }),
    );

    render(<MultasAdministrativasPage />);

    expect(
      await screen.findByText("No se encontraron contribuyentes"),
    ).toBeTruthy();
  });

  it("shows the error state and retries with Reintentar", async () => {
    mockedSearch.mockResolvedValueOnce({
      success: false,
      data: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
      error: "Error del servidor",
    });

    render(<MultasAdministrativasPage />);

    expect(await screen.findByText("Error del servidor")).toBeTruthy();

    mockedSearch.mockResolvedValue(okResponse());
    fireEvent.click(screen.getByRole("button", { name: /Reintentar/ }));

    expect(await screen.findByText("0200002")).toBeTruthy();
  });
});
