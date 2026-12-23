"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { fetchObjectPermissionsAction } from "./access-actions";

const PERMISSIONS_STORAGE_KEY = "sigmun:lastIdAcceso";
// Ruta relativa: passa por el rewrite de Next (/api → backend) para que la
// cookie HttpOnly de sesión viaje en la conexión SSE.
const ACCESS_EVENTS_URL = "/api/seguridad/object-access/events";

export interface AccessContextValue {
  permissions: Map<string, boolean>;
  loading: boolean;
  hasAccess: (idObjeto: string) => boolean;
  loadPermissions: (idAcceso: string) => Promise<void>;
  invalidatePermissions: () => void;
  /** Se incrementa cuando el backend notifica un cambio de accesos. */
  accessVersion: number;
}

const AccessContext = createContext<AccessContextValue | null>(null);

export function AccessProvider({ children }: { children: React.ReactNode }) {
  const [permissions, setPermissions] = useState<Map<string, boolean>>(
    () => new Map(),
  );
  const [loading, setLoading] = useState(false);
  const [accessVersion, setAccessVersion] = useState(0);
  const loadedRef = useRef(false);

  // ── Load permissions for a given id_acceso ──
  const loadPermissions = useCallback(async (idAcceso: string) => {
    if (!idAcceso) return;
    setLoading(true);
    try {
      const result = await fetchObjectPermissionsAction(idAcceso);
      if (result.success && result.data) {
        const map = new Map<string, boolean>();
        for (const p of result.data) {
          map.set(p.id_objeto, Boolean(p.bacceso));
        }
        setPermissions(map);
      } else {
        setPermissions(new Map());
      }
      // Persist for page refreshes / server restarts
      try {
        sessionStorage.setItem(PERMISSIONS_STORAGE_KEY, idAcceso);
      } catch {}
    } catch {
      setPermissions(new Map());
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Auto-load permissions on mount (survives page refresh) ──
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    try {
      const saved = sessionStorage.getItem(PERMISSIONS_STORAGE_KEY);
      if (saved) {
        queueMicrotask(() => {
          void loadPermissions(saved);
        });
      }
    } catch {}
  }, [loadPermissions]);

  // ── Live access changes (SSE) ──
  // El backend publica cuando cambian los permisos de este usuario; el menú
  // y los permisos se refrescan sin recargar la página.
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    const source = new EventSource(ACCESS_EVENTS_URL, {
      withCredentials: true,
    });

    const handleInvalidated = () => {
      setAccessVersion((version) => version + 1);
      try {
        const saved = sessionStorage.getItem(PERMISSIONS_STORAGE_KEY);
        if (saved) {
          void loadPermissions(saved);
        } else {
          setPermissions(new Map());
        }
      } catch {
        setPermissions(new Map());
      }
    };

    source.addEventListener("access:invalidated", handleInvalidated);

    return () => {
      source.removeEventListener("access:invalidated", handleInvalidated);
      source.close();
    };
  }, [loadPermissions]);

  const hasAccess = useCallback(
    (idObjeto: string) => permissions.get(idObjeto) === true,
    [permissions],
  );

  const invalidatePermissions = useCallback(() => {
    setPermissions(new Map());
    try {
      sessionStorage.removeItem(PERMISSIONS_STORAGE_KEY);
    } catch {}
  }, []);

  const value = useMemo<AccessContextValue>(
    () => ({
      permissions,
      loading,
      hasAccess,
      loadPermissions,
      invalidatePermissions,
      accessVersion,
    }),
    [
      permissions,
      loading,
      hasAccess,
      loadPermissions,
      invalidatePermissions,
      accessVersion,
    ],
  );

  return (
    <AccessContext.Provider value={value}>{children}</AccessContext.Provider>
  );
}

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessContext);
  if (!ctx) {
    throw new Error("useAccess must be used within an AccessProvider");
  }
  return ctx;
}
