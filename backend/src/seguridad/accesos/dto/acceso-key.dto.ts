import { z } from 'zod';

/**
 * Clave de una fila de Acceso.MAcceso. La PK real es (id_acceso, orden):
 * el mismo código puede existir como menú ('M') y como opción ('O').
 */
export const AccesoKeySchema = z.object({
  id: z.string().min(1).max(8),
  orden: z.string().max(8).optional().default(''),
});

export type AccesoKeyDto = z.infer<typeof AccesoKeySchema>;
