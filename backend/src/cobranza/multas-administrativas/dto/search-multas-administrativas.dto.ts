import { z } from 'zod';

/**
 * Criterios de busqueda del legacy `mantcontrimultaadmin/index`:
 * - C: codigo exacto (el SP rellena con ceros a la izquierda hasta 7).
 * - N: nombres / paterno / materno con LIKE parcial combinados con AND.
 * - R: razon social (nombres LIKE).
 * - D: numero de documento con LIKE parcial.
 */
export const TipoBusquedaMultaAdminSchema = z.enum(['C', 'N', 'R', 'D']);

/**
 * Los filtros de texto viajan al SP, que arma SQL dinamico concatenandolos.
 * Se restringen a caracteres seguros (sin comillas ni signos de sentencia)
 * para que un valor del cliente no pueda romper o inyectar en esa consulta.
 */
const SafeNameSchema = z
  .string()
  .max(200)
  .regex(
    /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .,()/-]*$/,
    'El criterio contiene caracteres no permitidos',
  );

export const SearchMultasAdministrativasSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  TipoBusqueda: TipoBusquedaMultaAdminSchema,
  Codigo: z
    .string()
    .max(7)
    .regex(/^\d*$/, 'El codigo solo admite digitos')
    .optional()
    .transform((v) => v ?? ''),
  Paterno: SafeNameSchema.max(50)
    .optional()
    .transform((v) => v ?? ''),
  Materno: SafeNameSchema.max(50)
    .optional()
    .transform((v) => v ?? ''),
  Nombres: SafeNameSchema.optional().transform((v) => v ?? ''),
  Razon: SafeNameSchema.optional().transform((v) => v ?? ''),
  NumDoc: z
    .string()
    .max(11)
    .regex(/^[A-Za-z0-9]*$/, 'El documento solo admite letras y digitos')
    .optional()
    .transform((v) => v ?? ''),
});

export type SearchMultasAdministrativasDto = z.infer<
  typeof SearchMultasAdministrativasSchema
>;
