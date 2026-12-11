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

describe("Sidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accessState.accessVersion = 0;
    accessState.loadPermissions.mockReset();
    mockedFetchModules.mockResolvedValue([
      { id: "1", orden: "M", title: "Seguridad" },
    ]);
    mockedFetchSubmenus.mockResolvedValue([
      {
        id: "10",
        orden: "M",
        title: "Perfiles",
        path: "seguridad/perfiles",
        icon: "",
        form: "",
      },
    ]);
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

  it("refreshes the submenus of the open module after an access change", async () => {
    const { rerender } = render(<Sidebar />);
    await screen.findByText("Seguridad");

    fireEvent.click(screen.getByText("Seguridad"));
    await screen.findByText("Perfiles");
    expect(mockedFetchSubmenus).toHaveBeenCalledTimes(1);
    expect(mockedFetchSubmenus).toHaveBeenCalledWith("1", "M");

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
});
