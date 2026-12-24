/**
 * Contratos del modulo cobranza/multas-administrativas.
 *
 * Origen legacy: mantcontrimultaadmin/index.
 * Fuente de datos: Rentas.sp_Mcontribuyente_MultasAdmin @busc=5 (pagina) y
 * @busc=6 (count). El branch de count devuelve la columna sin nombre.
 */

/** Fila del SP `Rentas.sp_Mcontribuyente_MultasAdmin` (@busc=5). */
export interface SpMultaAdminRow {
  codigo: string;
  num_doc: string | null;
  nombres: string | null;
  paterno: string | null;
  materno: string | null;
  documento: string | null;
  tipo_detalle: string | null;
  /** "predios / vehiculos" (CONCAT de Getcantidad_predio y Getcantidad_vehiculo). */
  cabtidad: string | null;
  /** 'SI' | 'NO' segun Rentas.getMultaAdmin_contrib. */
  multa: string | null;
  ROW?: string | number;
}

/** Fila que expone la API. */
export interface MultasAdministrativasRow {
  codigo: string;
  tipoContribuyente: string;
  documento: string;
  numDoc: string;
  nombres: string;
  paterno: string;
  materno: string;
  /** "predios / vehiculos". */
  predios: string;
  /** 'SI' | 'NO'. */
  multaAdmin: string;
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
