"use server";

import { cookies } from "next/headers";

const AUTH_COOKIE_NAME = "SIGMUN_AUTH";
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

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

const BASE = "/cobranza/multas-administrativas";

export type TipoBusqueda = "C" | "N" | "R" | "D";

export interface MultasAdministrativasRow {
  codigo: string;
  tipoContribuyente: string;
  documento: string;
  numDoc: string;
  nombres: string;
  paterno: string;
  materno: string;
  predios: string;
  multaAdmin: string;
}

export interface SearchMultasAdministrativasFilters {
  tipo: TipoBusqueda;
  codigo?: string;
  paterno?: string;
  materno?: string;
  nombres?: string;
  razon?: string;
  numDoc?: string;
}

export interface SearchMultasAdministrativasResult {
  success: boolean;
  data: MultasAdministrativasRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  error?: string;
}

// ── Mantenimiento de multas administrativas del contribuyente ──

export interface MultaAdminContribuyente {
  codigo: string;
  numDoc: string;
  nombre: string;
  idTipocontri: string;
}

export interface MultaAdminRow {
  numeroMulta: string;
  preimpreso: string;
  annoMulta: string;
  fechaMulta: string;
  infraccion: string;
  montoMulta: number;
  estado: string;
  descripcionEstado: string;
  cantidad: number;
  base: number;
  fechaNotificacion: string;
  eResolucion: string;
  autoridad: string;
}

export interface ListMultasAdminResult {
  success: boolean;
  data: MultaAdminRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  error?: string;
}

export interface MultaAdminDetalle {
  codigo: string;
  preimpreso: string;
  annoMulta: string;
  numeroMulta: string;
  fechaMulta: string;
  annoArea: string;
  codigoArea: string;
  tipoInfraccion: string;
  codigoInfraccion: string;
  codigoAdicional: string;
  montoMulta: number;
  antecedente: string;
  numeroNotificacion: string;
  estado: string;
  numeroRecibo: string;
  cantidad: number;
  codigoAutoridadMunicipal: string;
  base: number;
  factor: number;
  fechaNotificacion: string;
  glosa: string;
  eResolucion: string;
  fechaNotificacionResolucion: string;
  nResolucion: string;
  glosaNotificacion: string;
  vehiculo: string;
}

export interface MultaAdminComboOption {
  value: string;
  label: string;
}

export interface MultaAdminCombos {
  autoridades: MultaAdminComboOption[];
  estados: MultaAdminComboOption[];
  areas: MultaAdminComboOption[];
}

export interface GrabarMultaAdminInput {
  codigo: string;
  numeroMulta?: string;
  codigoAutoridadMunicipal: string;
  fechaMulta: string;
  fechaNotificacion?: string;
  antecedente?: string;
  preimpreso: string;
  annoArea?: string;
  codigoArea?: string;
  codigoInfraccion?: string;
  cantidad?: number;
  base?: number;
  factor?: number;
  montoTotal?: number;
  estado: string;
  glosa?: string;
  presentaResolucion?: boolean;
  fechaResolucion?: string;
  nResolucion?: string;
  glosaNotificacion?: string;
  esGuardiania?: boolean;
  vehiculo?: "" | "M" | "C";
  diasInternado?: number;
  valorDia?: number;
  montoInternamiento?: number;
  operador?: string;
  estacion?: string;
}

export interface MultaAdminWriteResult {
  success: boolean;
  message?: string;
  error?: string;
}

async function postToBackend(path: string, body: unknown) {
  try {
    const response = await authFetch(`${BASE}${path}`, {
      method: "POST",
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const message: unknown = (errorData as { message?: unknown }).message;
      return {
        success: false as const,
        error:
          typeof message === "string"
            ? message
            : `Error ${response.status}`,
      };
    }
    const json = (await response.json()) as Record<string, unknown>;
    return { success: true as const, json };
  } catch {
    return {
      success: false as const,
      error: "Error de conexión con el servidor",
    };
  }
}

export async function getContribuyenteMultaAdminAction(
  codigo: string,
): Promise<
  { success: true; data: MultaAdminContribuyente } | { success: false; error: string }
> {
  const res = await postToBackend("/contribuyente", { codigo });
  if (!res.success) return { success: false, error: res.error };
  if (res.json.success !== true) {
    return {
      success: false,
      error:
        typeof res.json.error === "string"
          ? res.json.error
          : "Contribuyente no encontrado",
    };
  }
  return { success: true, data: res.json.data as MultaAdminContribuyente };
}

export async function listMultasAdminAction(
  codigo: string,
  page = 1,
  pageSize = 10,
): Promise<ListMultasAdminResult> {
  const res = await postToBackend("/multas", { codigo, page, pageSize });
  if (!res.success) {
    return {
      success: false,
      data: [],
      total: 0,
      page,
      pageSize,
      totalPages: 0,
      error: res.error,
    };
  }
  return {
    success: res.json.success === true,
    data: (res.json.data as MultaAdminRow[] | undefined) ?? [],
    total: Number(res.json.total ?? 0),
    page: Number(res.json.page ?? page),
    pageSize: Number(res.json.pageSize ?? pageSize),
    totalPages: Number(res.json.totalPages ?? 0),
    error: typeof res.json.error === "string" ? res.json.error : undefined,
  };
}

export async function getDetalleMultaAdminAction(
  codigo: string,
  numeroMulta: string,
): Promise<
  { success: true; data: MultaAdminDetalle } | { success: false; error: string }
> {
  const res = await postToBackend("/multa", { codigo, numeroMulta });
  if (!res.success) return { success: false, error: res.error };
  if (res.json.success !== true) {
    return {
      success: false,
      error:
        typeof res.json.error === "string"
          ? res.json.error
          : "Multa no encontrada",
    };
  }
  return { success: true, data: res.json.data as MultaAdminDetalle };
}

export async function getCombosMultaAdminAction(): Promise<
  { success: true; data: MultaAdminCombos } | { success: false; error: string }
> {
  const res = await postToBackend("/combos", {});
  if (!res.success) return { success: false, error: res.error };
  return { success: true, data: res.json as unknown as MultaAdminCombos };
}

export async function getTiposInfraccionAdminAction(
  codigoArea: string,
  annoArea = "",
): Promise<
  | { success: true; data: MultaAdminComboOption[] }
  | { success: false; error: string }
> {
  const res = await postToBackend("/tipos-infraccion", {
    codigoArea,
    annoArea,
  });
  if (!res.success) return { success: false, error: res.error };
  return { success: true, data: res.json as unknown as MultaAdminComboOption[] };
}

export async function getDetalleInfraccionAdminAction(
  codigoArea: string,
  tipoInfraccion: number,
  annoArea = "",
  idTipocontri = "",
): Promise<
  | { success: true; data: MultaAdminComboOption[] }
  | { success: false; error: string }
> {
  const res = await postToBackend("/detalle-infraccion", {
    codigoArea,
    tipoInfraccion,
    annoArea,
    idTipocontri,
  });
  if (!res.success) return { success: false, error: res.error };
  return { success: true, data: res.json as unknown as MultaAdminComboOption[] };
}

export async function getUitAdminAction(
  anno: string,
): Promise<{ success: true; data: number } | { success: false; error: string }> {
  const res = await postToBackend("/uit", { anno });
  if (!res.success) return { success: false, error: res.error };
  return { success: true, data: Number(res.json.data ?? 0) };
}

export async function grabarMultaAdminAction(
  payload: GrabarMultaAdminInput,
): Promise<MultaAdminWriteResult> {
  const res = await postToBackend("/grabar", payload);
  if (!res.success) return { success: false, error: res.error };
  if (res.json.success !== true) {
    return {
      success: false,
      error:
        typeof res.json.error === "string"
          ? res.json.error
          : "Error al grabar la multa administrativa",
    };
  }
  return {
    success: true,
    message:
      typeof res.json.message === "string" ? res.json.message : undefined,
  };
}

export async function eliminarMultaAdminAction(
  codigo: string,
  numeroMulta: string,
): Promise<MultaAdminWriteResult> {
  const res = await postToBackend("/eliminar", { codigo, numeroMulta });
  if (!res.success) return { success: false, error: res.error };
  if (res.json.success !== true) {
    return {
      success: false,
      error:
        typeof res.json.error === "string"
          ? res.json.error
          : "Error al eliminar la multa administrativa",
    };
  }
  return {
    success: true,
    message:
      typeof res.json.message === "string" ? res.json.message : undefined,
  };
}

export async function searchMultasAdministrativasAction(
  filters: SearchMultasAdministrativasFilters,
  page = 1,
  pageSize = 10,
): Promise<SearchMultasAdministrativasResult> {
  try {
    const response = await authFetch(`${BASE}/search`, {
      method: "POST",
      body: JSON.stringify({
        page,
        pageSize,
        TipoBusqueda: filters.tipo,
        Codigo: filters.codigo ?? "",
        Paterno: filters.paterno ?? "",
        Materno: filters.materno ?? "",
        Nombres: filters.nombres ?? "",
        Razon: filters.razon ?? "",
        NumDoc: filters.numDoc ?? "",
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        success: false,
        data: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
        error: text || `Error ${response.status}`,
      };
    }

    const json = await response.json();
    return {
      success: json.success ?? false,
      data: json.data ?? [],
      total: json.total ?? 0,
      page: json.page ?? page,
      pageSize: json.pageSize ?? pageSize,
      totalPages: json.totalPages ?? 0,
      error: json.error,
    };
  } catch {
    return {
      success: false,
      data: [],
      total: 0,
      page,
      pageSize,
      totalPages: 0,
      error: "Error de conexión con el servidor",
    };
  }
}
