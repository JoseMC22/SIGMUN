import { z } from 'zod';

// ── Estado de Cuenta: "Ver Detalle VT" (legacy Rentascaja/verdetallevt) ──
// The grid sends the receipt id as a string; Caja.MRecibos.idrecibo is
// numeric, so the boundary coerces and validates it.

export const DetalleVtSchema = z.object({
  idrecibo: z.coerce
    .number()
    .int('El idrecibo no es válido.')
    .positive('El idrecibo no es válido.'),
});

export type DetalleVtDto = z.infer<typeof DetalleVtSchema>;

/** One period row of the SP_Dvalores @msquery=1 result set. */
export interface DetalleVtRow {
  /** id (col [1]) !== 0 → hidden child row of its groupId group. */
  isChild: boolean;
  periodo: string;
  insoluto: number;
  reajuste: number;
  costoEmision: number;
  mora: number;
  total: number;
  groupId: string;
}

export interface DetalleVtData {
  documento: string;
  codigo: string;
  contribuyente: string;
  cargo: string;
  fechaRegistro: string;
  montoTotal: number;
  detalles: DetalleVtRow[];
}

export type DetalleVtResult =
  | { success: true; data: DetalleVtData }
  | { success: false; error: string };
