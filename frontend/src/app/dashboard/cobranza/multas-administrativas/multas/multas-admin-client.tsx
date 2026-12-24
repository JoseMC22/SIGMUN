"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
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

interface Props {
  codigo: string;
  onClose?: () => void;
}

/**
 * Mantenimiento de multas administrativas del contribuyente.
 * Layout tomado del popup legacy `Multasadmin/index`:
 * cabecera del contribuyente, banda "Mantenimiento de Multas Administrativas",
 * grilla con paginador y botones Nuevo / Recibo / Salir.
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
    <div className="bg-white text-slate-800">
      {/* Cabecera del contribuyente (legacy: Código / Nro Documento / Nombres) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 px-4 py-3">
        <label className="flex items-center gap-2 text-[11px] font-bold">
          Código:
          <input
            aria-label="Código"
            readOnly
            value={codigo}
            className="w-[110px] rounded border border-slate-300 bg-[#eef4fb] px-2 py-1 text-[11px] font-bold text-slate-800"
          />
        </label>
        <label className="flex items-center gap-2 text-[11px] font-bold">
          Nro. Documento:
          <input
            aria-label="Nro. Documento"
            readOnly
            value={header?.numDoc ?? ""}
            className="w-[140px] rounded border border-slate-300 bg-[#eef4fb] px-2 py-1 text-[11px]"
          />
        </label>
        <label className="flex flex-1 items-center gap-2 text-[11px] font-bold">
          Nombres:
          <input
            aria-label="Nombres"
            readOnly
            value={header?.nombre ?? ""}
            className="min-w-[180px] flex-1 rounded border border-slate-300 bg-[#eef4fb] px-2 py-1 text-[11px]"
          />
        </label>
      </div>

      <div className="space-y-3 p-4">
        <div className="rounded-t bg-[#5b9bd5] px-3 py-1.5 text-[12px] font-bold text-white">
          Mantenimiento de Multas Administrativas
        </div>

        <div className="border border-slate-300">
          <div className="bg-[#dce9f5] px-2 py-1 text-[11px] font-bold text-[#1f4e79]">
            Multas Administrativas
          </div>

          {notice && (
            <div className="border-b border-slate-200 bg-emerald-50 px-3 py-1.5 text-[10px] text-emerald-700">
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
                className="rounded border border-red-300 bg-white px-2 py-0.5 text-[10px] font-medium"
              >
                Reintentar
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[980px] border-collapse text-[10px]"
              data-testid="multas-admin-grid"
              role="grid"
            >
              <thead className="bg-[#e8eef5] text-[#1f2937]">
                <tr>
                  {COLUMNAS.map((head) => (
                    <th
                      key={head}
                      className="border-b border-r border-slate-300 px-2 py-1.5 text-left font-semibold uppercase"
                    >
                      {head}
                    </th>
                  ))}
                  <th
                    aria-label="Acciones"
                    className="border-b border-slate-300 px-2 py-1.5"
                  />
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={COLUMNAS.length + 1} className="py-8 text-center">
                      <span className="inline-flex items-center gap-2 text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando multas...
                      </span>
                    </td>
                  </tr>
                )}

                {!loading && !error && rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={COLUMNAS.length + 1}
                      className="py-10 text-center text-slate-500"
                    >
                      No se encontraron registros
                    </td>
                  </tr>
                )}

                {!loading &&
                  !error &&
                  rows.map((row, idx) => (
                    <tr
                      key={row.numeroMulta}
                      className={`border-b border-slate-200 ${
                        idx % 2 === 0 ? "bg-white" : "bg-slate-50/60"
                      }`}
                    >
                      <td className="border-r border-slate-100 px-2 py-1.5 text-slate-500">
                        {(page - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5">
                        {row.preimpreso}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5">
                        {row.annoMulta}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5 font-mono">
                        {row.numeroMulta}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5">
                        {row.fechaMulta}
                      </td>
                      <td className="max-w-[200px] truncate border-r border-slate-100 px-2 py-1.5">
                        {row.infraccion}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5 text-right font-mono">
                        {money(row.montoMulta)}
                      </td>
                      <td
                        className="border-r border-slate-100 px-2 py-1.5 text-center"
                        title={row.descripcionEstado}
                      >
                        {row.estado}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5 text-center">
                        {row.cantidad}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5 text-right font-mono">
                        {money(row.base)}
                      </td>
                      <td className="border-r border-slate-100 px-2 py-1.5">
                        {row.fechaNotificacion}
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex items-center justify-center gap-1">
                          {row.eResolucion === "1" && (
                            <span title="Multa con resolución">
                              <CheckCircle2
                                size={12}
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
                            className="rounded p-0.5 text-slate-400 transition hover:bg-sat-cyan/10 hover:text-sat-cyan focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            title="Eliminar Multa Administrativa"
                            aria-label={`Eliminar multa ${row.numeroMulta}`}
                            className="rounded p-0.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500 focus:outline-none focus:ring-2 focus:ring-red-300"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Barra de paginación estilo legacy */}
          {!error && (
            <div
              className="flex items-center justify-between border-t border-slate-200 bg-[#eef2f7] px-2 py-1 text-[10px] text-slate-600"
              data-testid="multas-admin-pagination"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(1)}
                  aria-label="Primera página"
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 disabled:opacity-40"
                >
                  «
                </button>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  aria-label="Anterior"
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 disabled:opacity-40"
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
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 disabled:opacity-40"
                >
                  ›
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(totalPages)}
                  aria-label="Última página"
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 disabled:opacity-40"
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

        <div className="flex items-center gap-2 border border-slate-300 bg-slate-50 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setModal({});
            }}
            className="rounded border border-[#7ea6c9] bg-gradient-to-b from-white to-[#dce9f5] px-3 py-1 text-[11px] font-medium text-slate-700 hover:from-[#eef4fb] hover:to-[#c9def2]"
          >
            Nuevo
          </button>
          <button
            type="button"
            onClick={handleRecibo}
            className="rounded border border-[#7ea6c9] bg-gradient-to-b from-white to-[#dce9f5] px-3 py-1 text-[11px] font-medium text-slate-700 hover:from-[#eef4fb] hover:to-[#c9def2]"
          >
            Recibo
          </button>
          <button
            type="button"
            onClick={handleSalir}
            className="rounded border border-[#7ea6c9] bg-gradient-to-b from-white to-[#dce9f5] px-3 py-1 text-[11px] font-medium text-slate-700 hover:from-[#eef4fb] hover:to-[#c9def2]"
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
