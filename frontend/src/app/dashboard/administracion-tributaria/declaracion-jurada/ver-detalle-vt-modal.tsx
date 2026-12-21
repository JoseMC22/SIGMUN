"use client";

import { useState, useEffect, Fragment } from "react";
import { X, Loader2 } from "lucide-react";
import { getDetalleVTAction, type DetalleVtData } from "@/actions/administracion-tributaria/declaracion-jurada";
import { useModalStack, isTopModal } from "@/hooks/use-modal-topmost";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  idrecibo: string;
}

const fmt = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function VerDetalleVtModal({ isOpen, onClose, idrecibo }: Props) {
  const [data, setData] = useState<DetalleVtData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** groupId → hijo visible? (legacy mostrardetalle: checkbox padre alterna
   *  la visibilidad de las filas hijas de su mismo id de grupo). */
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Modal-foco: solo el modal en la cima de la pila responde al Escape.
  const modalId = useModalStack(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopModal(modalId)) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, modalId, onClose]);

  // Carga al abrir; reset al cerrar.
  useEffect(() => {
    if (!isOpen) {
      setData(null);
      setError(null);
      setLoading(false);
      setExpandedGroups({});
      return;
    }
    if (!idrecibo) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    getDetalleVTAction(idrecibo)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setError(result.error);
          return;
        }
        setData(result.data);
      })
      .catch(() => {
        if (!cancelled) setError("Error al obtener el detalle del valor.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, idrecibo]);

  if (!isOpen) return null;

  const parents = (data?.detalles ?? []).filter((d) => !d.isChild);
  const childrenOf = (groupId: string) =>
    (data?.detalles ?? []).filter((d) => d.isChild && d.groupId === groupId);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between rounded-t-xl bg-linear-to-r from-sat-navy via-[#1b2b4a] to-slate-800 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-0.5 rounded-full bg-sat-cyan" />
            <h2 className="font-outfit text-sm font-bold tracking-tight text-white">
              Detalle de Orden de Pago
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

        {/* Body */}
        <div className="space-y-3 p-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-slate-500">
              <Loader2 size={16} className="animate-spin" />
              Cargando detalle…
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700"
            >
              {error}
            </div>
          ) : data ? (
            <>
              {/* Documento */}
              <h3 className="text-[13px] font-semibold text-slate-800">
                {data.documento}
              </h3>

              {/* Cabecera info */}
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div>
                  <span className="text-slate-400">Código:</span>{" "}
                  <span className="font-medium text-slate-700">{data.codigo}</span>
                </div>
                <div>
                  <span className="text-slate-400">Contribuyente:</span>{" "}
                  <span className="font-medium text-slate-700">{data.contribuyente}</span>
                </div>
                <div>
                  <span className="text-slate-400">Cargo:</span>{" "}
                  <span className="font-medium text-slate-700">{data.cargo}</span>
                </div>
                <div>
                  <span className="text-slate-400">Fecha Registro:</span>{" "}
                  <span className="font-medium text-slate-700">{data.fechaRegistro}</span>
                </div>
              </div>

              {/* Tabla de periodos */}
              <div className="max-h-[300px] overflow-auto rounded border border-slate-200">
                <table className="w-full text-[10px]">
                  <thead>
                    <tr>
                      <th className="sticky top-0 z-10 w-8 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-center" />
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-left text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Periodos
                      </th>
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Insoluto
                      </th>
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Reajuste
                      </th>
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Costo Emisión
                      </th>
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Mora
                      </th>
                      <th className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {parents.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-3 py-4 text-center text-[11px] text-slate-400">
                          Sin detalle de periodos.
                        </td>
                      </tr>
                    )}
                    {parents.map((row, idx) => (
                      <Fragment key={row.groupId || `p-${idx}`}>
                        <tr className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="px-2 py-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={!!expandedGroups[row.groupId]}
                              onChange={(e) =>
                                setExpandedGroups((prev) => ({
                                  ...prev,
                                  [row.groupId]: e.target.checked,
                                }))
                              }
                              className="h-3 w-3 rounded border-slate-300 accent-sat-cyan"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-left font-bold text-slate-700">
                            {row.periodo}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-slate-700">
                            {fmt(row.insoluto)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-slate-700">
                            {fmt(row.reajuste)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-slate-700">
                            {fmt(row.costoEmision)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-slate-700">
                            {fmt(row.mora)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold tabular-nums text-slate-700">
                            {fmt(row.total)}
                          </td>
                        </tr>
                        {expandedGroups[row.groupId] &&
                          childrenOf(row.groupId).map((child, cIdx) => (
                            <tr
                              key={`c-${row.groupId}-${cIdx}`}
                              className="border-b border-slate-100 bg-slate-50/60"
                            >
                              <td className="px-2 py-1.5 text-center" />
                              <td className="px-2 py-1.5 text-left text-slate-600">
                                {child.periodo}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                                {fmt(child.insoluto)}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                                {fmt(child.reajuste)}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                                {fmt(child.costoEmision)}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                                {fmt(child.mora)}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">
                                {fmt(child.total)}
                              </td>
                            </tr>
                          ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Monto Total */}
              <div className="flex items-center justify-end gap-2 text-[11px]">
                <span className="text-slate-400">Monto Total:</span>
                <input
                  type="text"
                  readOnly
                  value={fmt(data.montoTotal)}
                  className="w-24 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right tabular-nums text-slate-700"
                />
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 px-4 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Salir
          </button>
        </div>
      </div>
    </div>
  );
}
