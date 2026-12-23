import { z } from 'zod';

// ── Inquilino (determinación inquilino del predio — Rentas.sp_MInquilino @buscar 1..5) ──
//
// Port of AgregarInquilino() (js_rentas.js) + the legacy Zend actions
// inquilino / gridinquilino / crearinquilino / modificarinquilino /
// grabarinquilino / eliminarinquilino. Field names replicate the ids of the
// legacy forms (frminquilino / frmmodificarinquilino) to keep the 1:1 mapping.

// Identificación del predio dueño de los inquilinos.
export const InquilinoPredioSchema = z.object({
  codigo: z.string().trim().min(1, 'El código es obligatorio.'),
  anno: z.string().trim().min(1, 'El período es obligatorio.'),
  cod_pred: z.string().trim().min(1, 'El código de predio es obligatorio.'),
  anexo: z.string().trim().default(''),
  sub_anexo: z.string().trim().default(''),
});
export type InquilinoPredioDto = z.infer<typeof InquilinoPredioSchema>;

// Clave de un inquilino (idx de la grilla).
export const InquilinoIdxSchema = z.object({
  idx: z.string().trim().min(1, 'El idx es obligatorio.'),
});
export type InquilinoIdxDto = z.infer<typeof InquilinoIdxSchema>;

// Query del submodal de edición (legacy abría modificarinquilino con idpr=idx).
export const InquilinoModificarQuerySchema = z.object({
  idpr: z.string().trim().min(1, 'El idpr es obligatorio.'),
});
export type InquilinoModificarQueryDto = z.infer<typeof InquilinoModificarQuerySchema>;

// Grabar (frmmodificarinquilino): validaciones legacy de código / área construida.
export const InquilinoGrabarSchema = z.object({
  idx: z.string().trim().min(1, 'El idx es obligatorio.'),
  txtcodigoin: z.string().trim().min(1, 'Ingrese el inquilino'),
  txtareain: z.string().trim().min(1, 'Ingrese el area construida'),
  txtdesde: z.string().trim().default(''),
  txthasta: z.string().trim().default(''),
});
export type InquilinoGrabarDto = z.infer<typeof InquilinoGrabarSchema>;

// ── Tipos de respuesta ──

/** Fila de la grilla de inquilinos (mapeo posicional del legacy gridinquilinoAction). */
export interface InquilinoGridRow {
  idx: string;
  codigo: string;
  nombre: string;
  areaConstruida: string;
  estado: string;
  desde: string;
  hasta: string;
}

/** Inquilino actual para el submodal de edición. */
export interface InquilinoActual {
  idx: string;
  codigo: string;
  nombre: string;
  areaConstruida: string;
  desde: string;
  hasta: string;
}
