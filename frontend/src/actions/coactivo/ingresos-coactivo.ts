"use server";

import { cookies } from "next/headers";

const AUTH_COOKIE_NAME = "SIGMUN_AUTH";
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

async function authFetch(path: string, options?: RequestInit) {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get(AUTH_COOKIE_NAME);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  if (authCookie) {
    headers["Cookie"] = `${AUTH_COOKIE_NAME}=${authCookie.value}`;
  }
  return fetch(`${API_BASE}${path}`, { ...options, headers });
}

export type IngresosCoactivoRow = Record<string, unknown>;

export interface SearchIngresosCoactivoParams {
  desde: string;
  hasta: string;
  page?: number;
  pageSize?: number;
}

export interface IngresosCoactivoData {
  data: IngresosCoactivoRow[];
  total: number;
  totalImporte: number | null;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function searchIngresosCoactivoAction(
  params: SearchIngresosCoactivoParams,
): Promise<
  | ({ success: true } & IngresosCoactivoData)
  | { success: false; error: string }
> {
  try {
    const res = await authFetch("/coactivo/ingresos-coactivo/search", {
      method: "POST",
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        success: false,
        error:
          err.message ||
          err.error ||
          `Error ${res.status}: No se pudo consultar el reporte`,
      };
    }

    const data = await res.json();
    return {
      success: true,
      data: data.data ?? [],
      total: data.total ?? 0,
      totalImporte: data.totalImporte ?? null,
      page: data.page ?? 1,
      pageSize: data.pageSize ?? 15,
      totalPages: data.totalPages ?? 0,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Error al conectar con el servidor",
    };
  }
}
