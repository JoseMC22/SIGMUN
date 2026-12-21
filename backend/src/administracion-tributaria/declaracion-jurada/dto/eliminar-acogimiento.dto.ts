import { z } from 'zod';

// ── Estado de Cuenta: "Eliminar Acog." (legacy Rentascaja/eliminaracog) ──
// The grid sends the receipt id as a string; Caja.MRecibos.idrecibo is
// numeric, so the boundary coerces and validates it.

export const EliminarAcogimientoSchema = z.object({
  idrecibo: z.coerce
    .number()
    .int('El idrecibo no es válido.')
    .positive('El idrecibo no es válido.'),
});

export type EliminarAcogimientoDto = z.infer<typeof EliminarAcogimientoSchema>;

export interface EliminarAcogimientoParams {
  idrecibo: number;
  /** Authenticated username (uppercased) — never taken from the body. */
  operador: string;
  /** Client IP used as the station, matching the legacy audit columns. */
  estacion: string;
}

export type EliminarAcogimientoResult =
  | { success: true; message: string }
  | { success: false; error: string };
