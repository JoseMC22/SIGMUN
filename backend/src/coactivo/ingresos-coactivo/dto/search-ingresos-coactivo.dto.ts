import { z } from 'zod';

/** Formato estricto exigido por el SP: DD/MM/YYYY (ver spec S5). */
const FECHA_DMY = /^\d{2}\/\d{2}\/\d{4}$/;

/** Valida que la fecha exista en el calendario (mes 1-12, día real del mes). */
function esFechaReal(value: string): boolean {
  const [dd, mm, yyyy] = value.split('/').map(Number);
  if (mm < 1 || mm > 12 || dd < 1) return false;
  const fecha = new Date(Date.UTC(yyyy, mm - 1, dd));
  return (
    fecha.getUTCFullYear() === yyyy &&
    fecha.getUTCMonth() === mm - 1 &&
    fecha.getUTCDate() === dd
  );
}

export const SearchIngresosCoactivoSchema = z.object({
  desde: z
    .string()
    .min(1, 'La fecha inicial es requerida')
    .regex(FECHA_DMY, 'La fecha inicial debe tener el formato dd/MM/yyyy')
    .refine(esFechaReal, 'La fecha inicial no es una fecha válida'),
  hasta: z
    .string()
    .min(1, 'La fecha final es requerida')
    .regex(FECHA_DMY, 'La fecha final debe tener el formato dd/MM/yyyy')
    .refine(esFechaReal, 'La fecha final no es una fecha válida'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100000).optional().default(15),
});

export type SearchIngresosCoactivoDto = z.input<
  typeof SearchIngresosCoactivoSchema
>;

export type SearchIngresosCoactivoParsed = z.output<
  typeof SearchIngresosCoactivoSchema
>;
