/** Formatea un número con separador de miles y 2 decimales (es-PE). */
export function formatNumber(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
