/**
 * Las columnas del reporte las define el recordset de `COACTIVO.SP_MCOSTAS`
 * (@msquery = 14), por lo que la fila se modela como registro dinámico:
 * el frontend decide qué columnas mostrar a partir de sus claves (spec S6).
 */
export type IngresosCoactivoRow = Record<string, unknown>;

export interface IngresosCoactivoResponse {
  data: IngresosCoactivoRow[];
  total: number;
  totalImporte: number | null;
  page: number;
  pageSize: number;
  totalPages: number;
}
