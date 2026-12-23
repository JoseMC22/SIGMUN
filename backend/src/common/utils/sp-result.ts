/**
 * Los branches de COUNT de los SP de Seguridad (`SP_MAcceso @busc=6`,
 * `sp_TblPerfil @busc=6`, `sp_TblUsuarios @busc=6`) devuelven la columna del
 * total sin nombre (`{ "": 401 }`). Por eso el total se lee del primer valor
 * del primer registro, no por clave.
 */
export function readSpTotal(
  result: { recordset?: unknown[] } | null | undefined,
): number {
  const row = result?.recordset?.[0];
  if (!row || typeof row !== 'object') return 0;
  const value = Object.values(row as Record<string, unknown>)[0];
  const total = Number(value ?? 0);
  return Number.isFinite(total) ? total : 0;
}
