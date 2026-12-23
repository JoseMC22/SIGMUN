import { z } from 'zod';
import type { PredioComboOption } from './declaracion-jurada.types';

// ── Rústico (legacy rentas/rustico modal — Rentas.sp_MPRpred @buscar 1..8) ──
//
// Port of AgregarRustico() (js_rentas.js) + the legacy Zend actions
// rustico / gridrustico / crearrustico / modificarrustico / grabarrustico /
// eliminarrustico / arancelrustico. Field names replicate the ids of the
// legacy forms (frmrustico / frmmodificarrustico) to keep the 1:1 mapping.

// Identificación del predio dueño de los terrenos rústicos.
export const RusticoPredioSchema = z.object({
  codigo: z.string().trim().min(1, 'El código es obligatorio.'),
  anno: z.string().trim().min(1, 'El período es obligatorio.'),
  cod_pred: z.string().trim().min(1, 'El código de predio es obligatorio.'),
  anexo: z.string().trim().default(''),
  sub_anexo: z.string().trim().default(''),
});
export type RusticoPredioDto = z.infer<typeof RusticoPredioSchema>;

// Clave de un terreno rústico (idx de la grilla).
export const RusticoIdxSchema = z.object({
  idx: z.string().trim().min(1, 'El idx es obligatorio.'),
});
export type RusticoIdxDto = z.infer<typeof RusticoIdxSchema>;

// Query del submodal de edición (legacy abría modificarrustico con idpr=idx).
export const RusticoModificarQuerySchema = z.object({
  idpr: z.string().trim().min(1, 'El idpr es obligatorio.'),
});
export type RusticoModificarQueryDto = z.infer<typeof RusticoModificarQuerySchema>;

// Grabar (frmmodificarrustico): validaciones legacy de clasificación /
// categoría / área de terreno.
export const RusticoGrabarSchema = z.object({
  idx: z.string().trim().min(1, 'El idx es obligatorio.'),
  cbClasificacion: z
    .string()
    .trim()
    .min(1, 'Debe seleccionar la clasificacion'),
  cbinCategoria: z
    .string()
    .trim()
    .min(1, 'Debe seleccionar la categoria'),
  txtareaterreno: z
    .string()
    .trim()
    .min(1, 'Debe ingresar el area de terreno'),
});
export type RusticoGrabarDto = z.infer<typeof RusticoGrabarSchema>;

// Consulta de arancel (cambio de clasificación/categoría en el submodal).
export const RusticoArancelSchema = z.object({
  getvalue: z.string().trim().min(1, 'El idx es obligatorio.'),
  cbClasificacion: z
    .string()
    .trim()
    .min(1, 'Debe seleccionar la clasificacion'),
  cbinCategoria: z
    .string()
    .trim()
    .min(1, 'Debe seleccionar la categoria'),
});
export type RusticoArancelDto = z.infer<typeof RusticoArancelSchema>;

// ── Tipos de respuesta ──

/** Fila de la grilla rústica (mapeo posicional del legacy gridrusticoAction). */
export interface RusticoGridRow {
  idx: string;
  tierra: string;
  catego: string;
  arancel: string;
  hectaria: string;
  valuo: string;
}

/** Terreno rústico actual para el submodal de edición. */
export interface RusticoActual {
  idx: string;
  idArancel: string;
  idCategoria: string;
  arancel: string;
  hectareas: string;
  valuo: string;
}

/** Carga inicial del submodal de edición (combos + fila actual). */
export interface RusticoModificarData {
  clasificaciones: PredioComboOption[];
  categorias: PredioComboOption[];
  actual: RusticoActual;
}
