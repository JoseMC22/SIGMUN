import { z } from 'zod';

const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe estar en formato YYYY-MM-DD');

const OptionalIsoDate = z
  .union([IsoDate, z.literal('')])
  .optional()
  .transform((v) => v ?? '');

export const CodigoContribuyenteSchema = z.object({
  codigo: z.string().trim().min(1).max(7),
});
export type CodigoContribuyenteDto = z.infer<typeof CodigoContribuyenteSchema>;

export const ListMultasAdminSchema = z.object({
  codigo: z.string().trim().min(1).max(7),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
export type ListMultasAdminDto = z.infer<typeof ListMultasAdminSchema>;

export const DetalleMultaAdminSchema = z.object({
  codigo: z.string().trim().min(1).max(7),
  numeroMulta: z.string().trim().min(1).max(15),
});
export type DetalleMultaAdminDto = z.infer<typeof DetalleMultaAdminSchema>;

export const TiposInfraccionSchema = z.object({
  codigoArea: z.string().trim().min(1).max(50),
  annoArea: z.string().trim().max(4).optional().default(''),
});
export type TiposInfraccionDto = z.infer<typeof TiposInfraccionSchema>;

export const DetalleInfraccionSchema = TiposInfraccionSchema.extend({
  /**
   * Legacy: el combo Tipo entrega `area:tipo` (ej. `02SAL:1`); tambien se
   * acepta el tipo solo (`1`). El servicio extrae la parte numerica y el
   * area cuando vienen en el valor.
   */
  tipoInfraccion: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => v.length > 0, 'Seleccione el tipo de infraccion'),
  idTipocontri: z.string().trim().max(2).optional().default(''),
});
export type DetalleInfraccionDto = z.infer<typeof DetalleInfraccionSchema>;

export const UitSchema = z.object({
  anno: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'El anio debe tener 4 digitos'),
});
export type UitDto = z.infer<typeof UitSchema>;

export const GrabarMultaAdminSchema = z
  .object({
    codigo: z.string().trim().min(1).max(7),
    numeroMulta: z.string().trim().max(15).optional().default(''),
    codigoAutoridadMunicipal: z.string().trim().min(1).max(10),
    fechaMulta: IsoDate,
    fechaNotificacion: OptionalIsoDate,
    antecedente: z.string().trim().max(255).optional().default(''),
    preimpreso: z.string().trim().min(1).max(20),
    annoArea: z.string().trim().max(4).optional().default(''),
    codigoArea: z.string().trim().max(50).optional().default(''),
    /** Valor de opcion `area:tipo:cod:adicional:codAplicacion:factor`. */
    codigoInfraccion: z.string().trim().max(100).optional().default(''),
    cantidad: z.coerce.number().int().min(1).max(999).optional().default(1),
    base: z.coerce.number().min(0).optional().default(0),
    factor: z.coerce.number().min(0).optional().default(0),
    montoTotal: z.coerce.number().min(0).optional().default(0),
    estado: z.string().trim().min(1).max(4),
    glosa: z.string().trim().max(200).optional().default(''),
    presentaResolucion: z.boolean().optional().default(false),
    fechaResolucion: OptionalIsoDate,
    nResolucion: z.string().trim().max(30).optional().default(''),
    glosaNotificacion: z.string().trim().max(250).optional().default(''),
    esGuardiania: z.boolean().optional().default(false),
    vehiculo: z.enum(['M', 'C', '']).optional().default(''),
    diasInternado: z.coerce.number().min(0).optional().default(0),
    valorDia: z.coerce.number().min(0).optional().default(0),
    montoInternamiento: z.coerce.number().min(0).optional().default(0),
    operador: z.string().trim().max(50).optional().default(''),
    estacion: z.string().trim().max(50).optional().default(''),
  })
  .superRefine((value, ctx) => {
    if (value.presentaResolucion) {
      if (!value.fechaResolucion) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fechaResolucion'],
          message: 'Ingrese la fecha de la resolucion',
        });
      }
      if (!value.nResolucion) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nResolucion'],
          message: 'Ingrese el numero de resolucion',
        });
      }
      if (!value.glosaNotificacion) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['glosaNotificacion'],
          message: 'Ingrese la glosa de la resolucion',
        });
      }
    }

    if (value.esGuardiania) {
      if (!value.vehiculo) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['vehiculo'],
          message: 'Seleccione el vehiculo',
        });
      }
      if (value.diasInternado <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['diasInternado'],
          message: 'Ingrese los dias internados',
        });
      }
    } else if (value.codigoInfraccion.split(':').length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['codigoInfraccion'],
        message: 'Seleccione la infraccion',
      });
    }
  });

export type GrabarMultaAdminDto = z.infer<typeof GrabarMultaAdminSchema>;

export const EliminarMultaAdminSchema = z.object({
  codigo: z.string().trim().min(1).max(7),
  numeroMulta: z.string().trim().min(1).max(15),
});

export type EliminarMultaAdminDto = z.infer<typeof EliminarMultaAdminSchema>;
