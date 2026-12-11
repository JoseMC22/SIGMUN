import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { type ReactNode } from "react";
import { AccessProvider, useAccess } from "./access-context";

// Mock server action
vi.mock("./access-actions", () => ({
  fetchObjectPermissionsAction: vi.fn(),
}));

import { fetchObjectPermissionsAction } from "./access-actions";
const mockedFetchPermissions = vi.mocked(fetchObjectPermissionsAction);

class MockEventSource {
  static instances: MockEventSource[] = [];
  listeners: Record<string, Array<(event: MessageEvent) => void>> = {};
  close = vi.fn();

  constructor(
    public readonly url: string,
    public readonly init?: EventSourceInit,
  ) {
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    (this.listeners[type] ??= []).push(listener);
  }

  removeEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(
      (registered) => registered !== listener,
    );
  }

  emit(type: string) {
    for (const listener of this.listeners[type] ?? []) {
      listener(new MessageEvent(type));
    }
  }
}

function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AccessProvider>{children}</AccessProvider>;
  };
}

describe("AccessContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    MockEventSource.instances = [];
    vi.stubGlobal(
      "EventSource",
      MockEventSource as unknown as typeof EventSource,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("initial state", () => {
    it("starts with loading=false and empty permissions", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      expect(result.current.loading).toBe(false);
      expect(result.current.permissions.size).toBe(0);
    });

    it("hasAccess returns false for any id when permissions are empty", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      expect(result.current.hasAccess("any-id")).toBe(false);
      expect(result.current.hasAccess("btnGuardar")).toBe(false);
    });
  });

  describe("loadPermissions", () => {
    it("sets loading to false and populates permissions after fetch", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [
          { id_objeto: "btnGuardar", bacceso: 1 },
          { id_objeto: "btnEliminar", bacceso: 0 },
        ],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });

      expect(result.current.loading).toBe(false);
      expect(result.current.permissions.get("btnGuardar")).toBe(true);
      expect(result.current.permissions.get("btnEliminar")).toBe(false);
      expect(result.current.permissions.size).toBe(2);
    });

    it("replaces previous permissions on subsequent loads", async () => {
      mockedFetchPermissions
        .mockResolvedValueOnce({
          success: true,
          data: [{ id_objeto: "obj-a", bacceso: 1 }],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [{ id_objeto: "obj-b", bacceso: 1 }],
        });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("10");
      });
      expect(result.current.permissions.has("obj-a")).toBe(true);

      await act(async () => {
        await result.current.loadPermissions("20");
      });
      expect(result.current.permissions.has("obj-a")).toBe(false);
      expect(result.current.permissions.has("obj-b")).toBe(true);
    });

    it("sets loading=false even when fetch fails", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: false,
        error: "Network error",
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });

      expect(result.current.loading).toBe(false);
      expect(result.current.permissions.size).toBe(0);
    });
  });

  describe("hasAccess", () => {
    it("returns true for id_objeto with bacceso=1", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [
          { id_objeto: "btnGuardar", bacceso: 1 },
          { id_objeto: "btnEliminar", bacceso: 0 },
        ],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });

      expect(result.current.hasAccess("btnGuardar")).toBe(true);
    });

    it("returns false for id_objeto with bacceso=0", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [
          { id_objeto: "btnGuardar", bacceso: 1 },
          { id_objeto: "btnEliminar", bacceso: 0 },
        ],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });

      expect(result.current.hasAccess("btnEliminar")).toBe(false);
    });

    it("returns false for unknown id_objeto", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [{ id_objeto: "btnGuardar", bacceso: 1 }],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });

      expect(result.current.hasAccess("unknown-id")).toBe(false);
    });
  });

  describe("invalidatePermissions", () => {
    it("clears permissions for the given id_acceso", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [{ id_objeto: "btnGuardar", bacceso: 1 }],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });
      expect(result.current.permissions.size).toBe(1);

      act(() => {
        result.current.invalidatePermissions();
      });

      expect(result.current.permissions.size).toBe(0);
    });
  });

  describe("live access events", () => {
    it("opens an SSE connection to the object-access events endpoint", () => {
      const wrapper = createWrapper();
      renderHook(() => useAccess(), { wrapper });

      expect(MockEventSource.instances).toHaveLength(1);
      expect(MockEventSource.instances[0].url).toContain(
        "/seguridad/object-access/events",
      );
      expect(MockEventSource.instances[0].init).toEqual({
        withCredentials: true,
      });
    });

    it("increments accessVersion when the backend invalidates access", () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      expect(result.current.accessVersion).toBe(0);

      act(() => {
        MockEventSource.instances[0].emit("access:invalidated");
      });

      expect(result.current.accessVersion).toBe(1);
    });

    it("reloads the last loaded permissions after an invalidation", async () => {
      mockedFetchPermissions.mockResolvedValue({
        success: true,
        data: [{ id_objeto: "btnGuardar", bacceso: 1 }],
      });

      const wrapper = createWrapper();
      const { result } = renderHook(() => useAccess(), { wrapper });

      await act(async () => {
        await result.current.loadPermissions("42");
      });
      expect(mockedFetchPermissions).toHaveBeenCalledTimes(1);

      act(() => {
        MockEventSource.instances[0].emit("access:invalidated");
      });

      await waitFor(() => {
        expect(mockedFetchPermissions).toHaveBeenCalledTimes(2);
      });
      expect(mockedFetchPermissions).toHaveBeenLastCalledWith("42");
      expect(result.current.permissions.get("btnGuardar")).toBe(true);
    });

    it("closes the SSE connection on unmount", () => {
      const wrapper = createWrapper();
      const { unmount } = renderHook(() => useAccess(), { wrapper });

      const source = MockEventSource.instances[0];
      unmount();

      expect(source.close).toHaveBeenCalled();
    });
  });
});
