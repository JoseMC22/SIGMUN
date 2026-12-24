"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
  SearchX,
  Trash2,
} from "lucide-react";
import ConfirmDialog from "@/components/confirm-dialog";
import {
  eliminarMultaAdminAction,
  getContribuyenteMultaAdminAction,
  listMultasAdminAction,
  type MultaAdminContribuyente,
  type MultaAdminRow,
} from "@/actions/cobranza/multas-administrativas";
import MultaAdminModal from "./multa-admin-modal";

const PAGE_SIZE = 10;

const money = (value: number) =>
  value.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const COLUMNAS = [
  "#",
  "Preimp.",
  "Año",
  "# Multa",
  "Fecha",
  "Infracción",
  "Monto",
  "Estado",
  "Cantidad",
  "Base",
  "F. Notificación",
];

const NUMERIC_COLUMNS = new Set(["Monto", "Base"]);

const labelCls =
  "block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5 leading-none";
const readOnlyCls =
  "w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none";

interface Props {
  codigo: string;
  onClose?: () => void;
}

/**
 * Mantenimiento de multas administrativas del contribuyente.
 * Misma estructura funcional del popup legacy `Multasadmin/index`, usando los
 * componentes visuales del sistema (tokens SAT, labels e inputs estándar).
 */
export default function MultasAdminClient({ codigo, onClose }: Props) {
  const [header, setHeader] = useState<MultaAdminContribuyente | null>(null);
  const [rows, setRows] = useState<MultaAdminRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modal, setModal] = useState<{ numeroMulta?: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MultaAdminRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPage = useCallback(
    async (pageNum: number) => {
      setLoading(true);
      setError(null);
      const res = await listMultasAdminAction(codigo, pageNum, PAGE_SIZE);
      if (res.success) {
        setRows(res.data);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } else {
        setError(res.error ?? "Error al consultar las multas");
        setRows([]);
        setTotal(0);
        setTotalPages(0);
      }
      setLoading(false);
    },
    [codigo],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void getContribuyenteMultaAdminAction(codigo).then((res) => {
        if (res.success) setHeader(res.data);
      });
      void loadPage(1);
    }, 0);
    return () => clearTimeout(t);
  }, [codigo, loadPage]);

  const handleSaved = () => {
    setModal(null);
    setNotice("Operación realizada correctamente");
    void loadPage(page);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await eliminarMultaAdminAction(
      codigo,
      deleteTarget.numeroMulta,
    );
    setDeleting(false);
    setDeleteTarget(null);
    if (res.success) {
      setNotice(res.message ?? "Multa eliminada");
      void loadPage(page);
    } else {
      setError(res.error ?? "No se pudo eliminar la multa");
    }
  };

  const handlePageChange = (next: number) => {
    if (next < 1 || next > totalPages) return;
    void loadPage(next);
  };

  const handleSalir = () => {
    if (onClose) onClose();
    else window.location.href = "/dashboard/cobranza/multas-administrativas";
  };

  const handleRecibo = () => {
    setNotice(
      "Recibo: la consulta de recibos (cuentacorriente/mostrarrecibos) todavía no está portada.",
    );
  };

  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="bg-white font-inter text-slate-800">
      {/* Cabecera del contribuyente */}
      <div className="grid grid-cols-1 gap-2 border-b border-slate-100 px-4 py-3 md:grid-cols-12 md:items-end">
        <div className="md:col-span-2">
          <label htmlFor="multasCodigo" className={labelCls}>
            Código
          </label>
          <input
            id="multasCodigo"
            readOnly
            value={codigo}
            className={readOnlyCls}
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="multasNumDoc" className={labelCls}>
            Nro. Documento
          </label>
          <input
            id="multasNumDoc"
            readOnly
            value={header?.numDoc ?? ""}
            className={readOnlyCls}
          />
        </div>
        <div className="md:col-span-7">
          <label htmlFor="multasNombres" className={labelCls}>
            Nombres
          </label>
          <input
            id="multasNombres"
            readOnly
            value={header?.nombre ?? ""}
            className={readOnlyCls}
          />
        </div>
      </div>

      <div className="space-y-3 p-4">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-3 py-2">
            <div className="h-3.5 w-0.5 rounded-full bg-sat-cyan" />
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Mantenimiento de Multas Administrativas
            </span>
          </div>

          <div className="border-b border-slate-100 px-3 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Multas Administrativas
            </span>
          </div>

          {notice && (
            <div className="border-b border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
              {notice}
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">
              <span className="flex items-center gap-1.5">
                <AlertCircle size={13} />
                {error}
              </span>
              <button
                type="button"
                onClick={() => void loadPage(page)}
                className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-[10px] font-medium text-white transition hover:bg-red-700"
              >
                Reintentar
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[980px] border-collapse"
              data-testid="multas-admin-grid"
              role="grid"
            >
              <thead className="bg-gradient-to-r from-sat-navy to-[#1e3050]">
                <tr>
                  {COLUMNAS.map((head) => (
                    <th
                      key={head}
                      className={`border-b border-white/5 px-2 py-2 text-[9px] font-semibold uppercase text-white/90 whitespace-nowrap ${
                        NUMERIC_COLUMNS.has(head) ? "text-right" : "text-left"
                      }`}
                    >
                      {head}
                    </th>
                  ))}
                  <th
                    aria-label="Acciones"
                    className="border-b border-white/5 px-2 py-2 text-center text-[9px] font-semibold uppercase text-white/90"
                  >
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && (
                  <tr>
                    <td
                      colSpan={COLUMNAS.length + 1}
                      className="py-8 text-center text-xs text-slate-500"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-sat-cyan" />
                        Cargando multas...
                      </span>
                    </td>
                  </tr>
                )}

                {!loading && !error && rows.length === 0 && (
                  <tr>
                    <td colSpan={COLUMNAS.length + 1} className="py-12">
                      <div className="flex flex-col items-center justify-center">
                        <div className="mb-2 rounded-full bg-slate-100 p-3">
                          <SearchX size={22} className="text-slate-300" />
                        </div>
                        <p className="text-sm font-medium text-slate-500">
                          No se encontraron registros
                        </p>
                      </div>
                    </td>
                  </tr>
                )}

                {!loading &&
                  !error &&
                  rows.map((row, idx) => (
                    <tr
                      key={row.numeroMulta}
                      className={`transition hover:bg-slate-50 ${
                        idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                      }`}
                    >
                      <td className="px-2 py-1.5 font-mono text-[10px] text-slate-400">
                        {(page - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-slate-600">
                        {row.preimpreso}
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-slate-600">
                        {row.annoMulta}
                      </td>
                      <td className="px-2 py-1.5 font-mono text-[10px] text-slate-700">
                        {row.numeroMulta}
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-slate-600">
                        {row.fechaMulta}
                      </td>
                      <td className="max-w-[200px] truncate px-2 py-1.5 text-[10px] text-slate-600">
                        {row.infraccion}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-[10px] text-slate-700">
                        {money(row.montoMulta)}
                      </td>
                      <td
                        className="px-2 py-1.5 text-center text-[10px] text-slate-600"
                        title={row.descripcionEstado}
                      >
                        {row.estado}
                      </td>
                      <td className="px-2 py-1.5 text-center text-[10px] text-slate-600">
                        {row.cantidad}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-[10px] text-slate-600">
                        {money(row.base)}
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-slate-600">
                        {row.fechaNotificacion}
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex items-center justify-center gap-1">
                          {row.eResolucion === "1" && (
                            <span title="Multa con resolución">
                              <CheckCircle2
                                size={13}
                                className="text-emerald-500"
                              />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setNotice(null);
                              setModal({ numeroMulta: row.numeroMulta });
                            }}
                            title="Editar Multa Administrativa"
                            aria-label={`Editar multa ${row.numeroMulta}`}
                            className="rounded p-1 text-slate-400 transition hover:bg-sat-cyan/10 hover:text-sat-cyan focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            title="Eliminar Multa Administrativa"
                            aria-label={`Eliminar multa ${row.numeroMulta}`}
                            className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-500 focus:outline-none focus:ring-2 focus:ring-red-300"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {!error && (
            <div
              className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-500"
              data-testid="multas-admin-pagination"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(1)}
                  aria-label="Primera página"
                  className="inline-flex items-center rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  «
                </button>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  aria-label="Anterior"
                  className="inline-flex items-center rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  ‹
                </button>
                <span className="px-1">
                  Página {totalPages ? page : 0} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  aria-label="Siguiente"
                  className="inline-flex items-center rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  ›
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(totalPages)}
                  aria-label="Última página"
                  className="inline-flex items-center rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  »
                </button>
              </div>
              <span>
                {total === 0
                  ? "No se encontraron registros"
                  : `Mostrando ${from} - ${to} de ${total}`}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setModal({});
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 focus:outline-none focus:ring-2 focus:ring-sat-cyan/40 active:scale-[0.98]"
          >
            <Plus size={12} />
            Nuevo
          </button>
          <button
            type="button"
            onClick={handleRecibo}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-sat-navy focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
          >
            <ReceiptText size={12} />
            Recibo
          </button>
          <button
            type="button"
            onClick={handleSalir}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-sat-navy focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
          >
            Salir
          </button>
        </div>
      </div>

      {modal && (
        <MultaAdminModal
          codigo={codigo}
          idTipocontri={header?.idTipocontri ?? ""}
          numeroMulta={modal.numeroMulta}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Eliminar multa administrativa"
        message={
          deleteTarget
            ? `¿Seguro de eliminar la multa ${deleteTarget.numeroMulta}?`
            : ""
        }
        confirmLabel="Eliminar"
        cancelLabel="No"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
