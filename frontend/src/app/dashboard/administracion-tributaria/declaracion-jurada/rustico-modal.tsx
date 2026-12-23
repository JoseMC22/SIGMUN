"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, Loader2 } from "lucide-react";
import {
  getRusticoGridAction,
  crearRusticoAction,
  getRusticoModificarAction,
  grabarRusticoAction,
  eliminarRusticoAction,
  getRusticoArancelAction,
  type RusticoGridRow,
} from "@/actions/administracion-tributaria/declaracion-jurada";
import { useModalStack, isTopModal } from "@/hooks/use-modal-topmost";
import ConfirmDialog from "@/components/confirm-dialog";

// ─── Props ────────────────────────────────────────────────

interface Props {
  isOpen: boolean;
  onClose: () => void;
  codigo: string;
  anno: string;
  codPred: string;
  anexo: string;
  subAnexo: string;
}

type Aviso = { type: "info" | "error" | "success"; text: string };

// ─── Formato de números (legacy: 2 decimales montos, 4 hectáreas) ──

const fmtMonto = (v: string): string =>
  Number(v || "0").toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtArea = (v: string): string =>
  Number(v || "0").toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });

// ─── Modal Rústico (autovalúo del terreno) ────────────────

export default function RusticoModal({
  isOpen,
  onClose,
  codigo,
  anno,
  codPred,
  anexo,
  subAnexo,
}: Props) {
  const modalId = useModalStack(isOpen);

  const [rows, setRows] = useState<RusticoGridRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [selected, setSelected] = useState<RusticoGridRow | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<"crear" | "eliminar" | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editIdx, setEditIdx] = useState("");

  // Token de cancelación: evita setear estado tras el desmontaje/cierre.
  const cancelRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  const cargarGrid = useCallback(async () => {
    const token = cancelRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getRusticoGridAction({ codigo, anno, codPred, anexo, subAnexo });
      if (token.cancelled) return;
      if (!res.success) {
        // El error se muestra en banner sin borrar la grilla (S11).
        setError(res.error);
        return;
      }
      setRows(res.data);
      setSelected(null);
    } finally {
      if (!token.cancelled) setLoading(false);
    }
  }, [codigo, anno, codPred, anexo, subAnexo]);

  // ── Carga de la grilla al abrir + reset de estado ──
  useEffect(() => {
    if (!isOpen) return;
    cancelRef.current = { cancelled: false };
    setRows([]);
    setSelected(null);
    setAviso(null);
    setError(null);
    setConfirmDialog(null);
    setEditOpen(false);
    void cargarGrid();
    return () => {
      cancelRef.current.cancelled = true;
    };
  }, [isOpen, cargarGrid]);

  // ── Escape cierra SOLO este modal si es el tope de la pila ──
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopModal(modalId)) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, modalId, onClose]);

  // ── Agregar ──
  const confirmarCrear = async () => {
    setConfirmLoading(true);
    const res = await crearRusticoAction({ codigo, anno, codPred, anexo, subAnexo });
    setConfirmLoading(false);
    setConfirmDialog(null);
    if (!res.success) {
      setAviso({ type: "error", text: res.error });
      return;
    }
    await cargarGrid();
  };

  // ── Modificar ──
  const abrirModificar = () => {
    setAviso(null);
    if (!selected) {
      setAviso({ type: "info", text: "Seleccione el Predio" });
      return;
    }
    setEditIdx(selected.idx);
    setEditOpen(true);
  };

  // ── Eliminar ──
  const abrirEliminar = () => {
    setAviso(null);
    if (!selected) {
      setAviso({ type: "info", text: "Seleccione el terreno" });
      return;
    }
    setConfirmDialog("eliminar");
  };

  const confirmarEliminar = async () => {
    if (!selected) return;
    setConfirmLoading(true);
    const res = await eliminarRusticoAction(selected.idx);
    setConfirmLoading(false);
    setConfirmDialog(null);
    if (!res.success) {
      setAviso({ type: "error", text: res.error });
      return;
    }
    await cargarGrid();
  };

  // ── Vuelta desde el submodal de edición ──
  const handleSaved = async (mensaje: string) => {
    setEditOpen(false);
    setAviso({ type: "success", text: mensaje });
    await cargarGrid();
  };

  const handleEditAviso = (msg: string) => setAviso({ type: "info", text: msg });

  if (!isOpen) return null;

  const bannerClass =
    aviso?.type === "error"
      ? "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-600"
      : aviso?.type === "success"
        ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-600"
        : "rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-medium text-sky-700";

  return (
    <>
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex max-h-[80vh] w-full max-w-3xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
          {/* ── Header ── */}
          <div className="flex items-center justify-between rounded-t-lg bg-linear-to-r from-sat-navy via-[#1b2b4a] to-slate-800 px-4 py-2 shrink-0">
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-0.5 rounded-full bg-sat-cyan" />
              <h2 className="font-outfit text-sm font-bold tracking-tight text-white">
                Predio Rústico
              </h2>
              <span className="ml-1 text-[10px] text-white/50">— {codPred}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          </div>

          {/* ── Body ── */}
          <div className="flex min-h-0 flex-1 flex-col px-4 py-2.5 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sat-navy">
              Determinacion del autovaluo del terreno
            </div>

            {/* Banner de avisos/validaciones (no borra la grilla) */}
            {aviso && (
              <div className={bannerClass} role={aviso.type === "error" ? "alert" : "status"}>
                {aviso.text}
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
                <Loader2 size={14} className="animate-spin" />
                Cargando terrenos...
              </div>
            )}

            {!loading && error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-600" role="alert">
                {error}
              </div>
            )}

            {/* La grilla permanece visible aun con banner de error (S11). */}
            {!loading && (
              <div className="min-h-0 flex-1 overflow-auto rounded-md border border-slate-200">
                <table className="w-full border-collapse text-left text-[11px] text-slate-700">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider border-b border-slate-200">Clasificación</th>
                      <th className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider border-b border-slate-200">Categoría</th>
                      <th className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider border-b border-slate-200 text-right">Arancel</th>
                      <th className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider border-b border-slate-200 text-right">Hectáreas</th>
                      <th className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider border-b border-slate-200 text-right">Valor Terreno</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                          Sin terrenos registrados
                        </td>
                      </tr>
                    )}
                    {rows.map((r) => (
                      <tr
                        key={r.idx}
                        onClick={() => setSelected(r)}
                        className={`cursor-pointer transition ${
                          selected?.idx === r.idx ? "bg-sat-cyan/10" : "hover:bg-slate-50"
                        }`}
                      >
                        {/* idx oculto (clave de la fila / selección) */}
                        <td className="px-3 py-1.5">{r.tierra}</td>
                        <td className="px-3 py-1.5">{r.catego}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{fmtMonto(r.arancel)}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{fmtArea(r.hectaria)}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{fmtMonto(r.valuo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div className="flex shrink-0 items-center justify-end gap-1.5 border-t border-slate-200 bg-slate-50/60 px-4 py-2">
            <button
              type="button"
              onClick={() => {
                setAviso(null);
                setConfirmDialog("crear");
              }}
              disabled={loading}
              className="rounded-md bg-sat-cyan px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              Agregar
            </button>
            <button
              type="button"
              onClick={abrirModificar}
              disabled={loading}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Modificar
            </button>
            <button
              type="button"
              onClick={abrirEliminar}
              disabled={loading}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Eliminar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>

      {/* Confirmaciones (crear / eliminar) */}
      <ConfirmDialog
        isOpen={confirmDialog === "crear"}
        title="Agregar Terreno"
        message="Se ingresara un nuevo terreno, Seguro de Continuar?"
        loading={confirmLoading}
        onConfirm={confirmarCrear}
        onCancel={() => setConfirmDialog(null)}
      />
      <ConfirmDialog
        isOpen={confirmDialog === "eliminar"}
        title="Eliminar Terreno"
        message="Se eliminara la instalacion, Seguro de Continuar?"
        loading={confirmLoading}
        onConfirm={confirmarEliminar}
        onCancel={() => setConfirmDialog(null)}
      />

      {/* Submodal de edición */}
      <RusticoEditModal
        isOpen={editOpen}
        idx={editIdx}
        onClose={() => setEditOpen(false)}
        onSaved={handleSaved}
        onAviso={handleEditAviso}
      />
    </>
  );
}

// ─── Submodal de edición (legacy: modificarrustico.phtml) ──

interface RusticoEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  idx: string;
  /** Al grabar con éxito: mensaje del SP (el padre lo muestra en su banner y recarga). */
  onSaved: (mensaje: string) => void;
  /** Avisos de validación que se muestran en el banner del padre. */
  onAviso: (msg: string) => void;
}

function RusticoEditModal({ isOpen, onClose, idx, onSaved, onAviso }: RusticoEditModalProps) {
  const modalId = useModalStack(isOpen);

  const [clasificaciones, setClasificaciones] = useState<{ value: string; label: string }[]>([]);
  const [categorias, setCategorias] = useState<{ value: string; label: string }[]>([]);
  const [cbClasificacion, setCbClasificacion] = useState("");
  const [cbinCategoria, setCbinCategoria] = useState("");
  const [hectareas, setHectareas] = useState("");
  const [arancel, setArancel] = useState("");
  const [valuo, setValuo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [grabando, setGrabando] = useState(false);
  const [grabarError, setGrabarError] = useState<string | null>(null);

  // ── Carga de combos + fila actual al abrirse ──
  useEffect(() => {
    if (!isOpen || !idx) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setGrabarError(null);
    (async () => {
      const res = await getRusticoModificarAction(idx);
      if (cancelled) return;
      if (!res.success) {
        setError(res.error);
        setLoading(false);
        return;
      }
      setClasificaciones(res.data.clasificaciones);
      setCategorias(res.data.categorias);
      setCbClasificacion(res.data.actual.idArancel);
      setCbinCategoria(res.data.actual.idCategoria);
      setHectareas(res.data.actual.hectareas);
      setArancel(res.data.actual.arancel);
      setValuo(res.data.actual.valuo);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, idx]);

  // ── Escape cierra SOLO este submodal si es el tope de la pila ──
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopModal(modalId)) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, modalId, onClose]);

  const fmtValuo = (ha: string, ar: string): string =>
    (Number(ha || "0") * Number(ar || "0")).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  // Cambio de clasificación/categoría: con ambos seleccionados pide el arancel
  // al SP (@buscar=8) y recalcula el valor del terreno.
  const cambiarSelect = async (nuevoClas: string, nuevoCat: string) => {
    if (!nuevoClas || !nuevoCat) return;
    const res = await getRusticoArancelAction({
      getvalue: idx,
      cbClasificacion: nuevoClas,
      cbinCategoria: nuevoCat,
    });
    if (!res.success) {
      setGrabarError(res.error);
      return;
    }
    setArancel(res.data.arancel);
    setValuo(fmtValuo(hectareas, res.data.arancel));
  };

  const onClasificacionChange = (v: string) => {
    setCbClasificacion(v);
    void cambiarSelect(v, cbinCategoria);
  };

  const onCategoriaChange = (v: string) => {
    setCbinCategoria(v);
    void cambiarSelect(cbClasificacion, v);
  };

  const onHectareasChange = (v: string) => {
    setHectareas(v);
    setValuo(fmtValuo(v, arancel));
  };

  const grabar = async () => {
    setGrabarError(null);
    if (!cbClasificacion) {
      onAviso("Debe seleccionar la clasificacion");
      return;
    }
    if (!cbinCategoria) {
      onAviso("Debe seleccionar la categoria");
      return;
    }
    setGrabando(true);
    const res = await grabarRusticoAction({
      idx,
      cbClasificacion,
      cbinCategoria,
      txtareaterreno: hectareas.replace(/,/g, ""),
    });
    setGrabando(false);
    if (!res.success) {
      setGrabarError(res.error);
      return;
    }
    onSaved(res.data.mensaje);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex w-full max-w-lg flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* ── Header ── */}
        <div className="flex items-center justify-between rounded-t-lg bg-linear-to-r from-sat-navy via-[#1b2b4a] to-slate-800 px-4 py-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-0.5 rounded-full bg-sat-cyan" />
            <h2 className="font-outfit text-sm font-bold tracking-tight text-white">
              Modificar Rústico
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="space-y-2 px-4 py-3">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" />
              Cargando terreno...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-600" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rustico-clasificacion" className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-px">
                    Clasificación
                  </label>
                  <select
                    id="rustico-clasificacion"
                    value={cbClasificacion}
                    onChange={(e) => onClasificacionChange(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {clasificaciones.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rustico-categoria" className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-px">
                    Categoría
                  </label>
                  <select
                    id="rustico-categoria"
                    value={cbinCategoria}
                    onChange={(e) => onCategoriaChange(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {categorias.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rustico-area" className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-px">
                    Area Terreno (ha)
                  </label>
                  <input
                    id="rustico-area"
                    type="text"
                    inputMode="decimal"
                    value={hectareas}
                    onChange={(e) => onHectareasChange(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="rustico-arancel" className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-px">
                    Arancel
                  </label>
                  <input
                    id="rustico-arancel"
                    type="text"
                    value={fmtMonto(arancel)}
                    readOnly
                    className="w-full rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label htmlFor="rustico-valuo" className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-none mb-px">
                    Valor de Terreno
                  </label>
                  <input
                    id="rustico-valuo"
                    type="text"
                    value={valuo}
                    readOnly
                    className="w-full rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              {grabarError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-600" role="alert">
                  {grabarError}
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex shrink-0 items-center justify-end gap-1.5 border-t border-slate-200 bg-slate-50/60 px-4 py-2">
          <button
            type="button"
            onClick={grabar}
            disabled={loading || grabando}
            className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-4 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            {grabando && <Loader2 size={13} className="animate-spin" />}
            Grabar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
