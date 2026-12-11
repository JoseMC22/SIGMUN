import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Sidebar } from "./sidebar";

const accessState = {
  accessVersion: 0,
  loadPermissions: vi.fn(),
};

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("@/lib/access-context", () => ({
  useAccess: () => accessState,
}));

vi.mock("@/actions/menu", () => ({
  fetchModulesAction: vi.fn(),
  fetchSubmenusAction: vi.fn(),
}));

import { fetchModulesAction, fetchSubmenusAction } from "@/actions/menu";

const mockedFetchModules = vi.mocked(fetchModulesAction);
const mockedFetchSubmenus = vi.mocked(fetchSubmenusAction);

const GRUPO_MAESTROS = {
  id: "01.01.00",
  orden: "M",
  title: "Maestros",
  path: "",
  icon: "",
  form: "",
  children: [
    {
      id: "01.01.01",
      orden: "M",
      title: "Maestro De Contribuyentes",
      path: "administracion-tributaria/maestro-contribuyentes",
      icon: "",
      form: "",
    },
  ],
};

describe("Sidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accessState.accessVersion = 0;
    accessState.loadPermissions.mockReset();
    mockedFetchModules.mockResolvedValue([
      { id: "01.00.00", orden: "M", title: "Seguridad" },
    ]);
    mockedFetchSubmenus.mockResolvedValue([GRUPO_MAESTROS]);
  });

  it("loads modules on mount", async () => {
    render(<Sidebar />);

    await screen.findByText("Seguridad");
    expect(mockedFetchModules).toHaveBeenCalledTimes(1);
  });

  it("refetches modules when the access version changes", async () => {
    const { rerender } = render(<Sidebar />);
    await screen.findByText("Seguridad");
    expect(mockedFetchModules).toHaveBeenCalledTimes(1);

    accessState.accessVersion = 1;
    rerender(<Sidebar />);

    await waitFor(() => {
      expect(mockedFetchModules).toHaveBeenCalledTimes(2);
    });
  });

  it("shows the second level and expands it into third-level screens", async () => {
    render(<Sidebar />);
    await screen.findByText("Seguridad");

    fireEvent.click(screen.getByText("Seguridad"));
    await screen.findByText("Maestros");
    expect(mockedFetchSubmenus).toHaveBeenCalledWith("01.00.00", "M");
    // El tercer nivel no se muestra hasta expandir el grupo.
    expect(screen.queryByText("Maestro De Contribuyentes")).toBeNull();

    fireEvent.click(screen.getByText("Maestros"));

    expect(
      screen.getByText("Maestro De Contribuyentes"),
    ).toBeTruthy();
  });

  it("refreshes the submenus of the open module after an access change", async () => {
    const { rerender } = render(<Sidebar />);
    await screen.findByText("Seguridad");

    fireEvent.click(screen.getByText("Seguridad"));
    await screen.findByText("Maestros");
    expect(mockedFetchSubmenus).toHaveBeenCalledTimes(1);

    accessState.accessVersion = 1;
    rerender(<Sidebar />);

    await waitFor(() => {
      expect(mockedFetchSubmenus).toHaveBeenCalledTimes(2);
    });
  });

  it("renders the same id_acceso twice when the orden differs", async () => {
    mockedFetchModules.mockResolvedValue([
      { id: "02.03.01", orden: "M", title: "Reportes" },
      { id: "02.03.01", orden: "O", title: "Pagos Entradas / Pagar" },
    ]);

    render(<Sidebar />);

    await screen.findByText("Reportes");
    expect(screen.getByText("Pagos Entradas / Pagar")).toBeTruthy();
  });

  it("keeps a second level that is also a screen reachable as a link", async () => {
    mockedFetchSubmenus.mockResolvedValue([
      {
        ...GRUPO_MAESTROS,
        id: "01.03.00",
        title: "Reportes",
        path: "administracion-tributaria/reportes",
      },
    ]);

    render(<Sidebar />);
    await screen.findByText("Seguridad");
    fireEvent.click(screen.getByText("Seguridad"));

    const link = await screen.findByRole("link", { name: "Reportes" });
    expect(link.getAttribute("href")).toBe(
      "/dashboard/administracion-tributaria/reportes",
    );
  });

  it("does not link screens that have no route yet", async () => {
    mockedFetchSubmenus.mockResolvedValue([
      {
        ...GRUPO_MAESTROS,
        children: [
          {
            id: "01.01.02",
            orden: "M",
            title: "Pantalla sin ruta",
            path: "",
            icon: "",
            form: "",
          },
        ],
      },
    ]);

    render(<Sidebar />);
    await screen.findByText("Seguridad");
    fireEvent.click(screen.getByText("Seguridad"));
    const grupo = await screen.findByText("Maestros");
    fireEvent.click(grupo);

    const item = screen.getByText("Pantalla sin ruta");
    expect(item.closest("a")).toBeNull();
  });
});
