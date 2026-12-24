"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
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

interface Props {
  codigo: string;
}

export default function MultasAdminClient({ codigo }: Props) {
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

  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-sat-navy via-[#1b2b4a] to-slate-800 px-5 py-4 shadow-sm">
        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-white/15 to-white/5 ring-1 ring-white/10 backdrop-blur-sm">
            <ReceiptText size={18} className="text-white" />
          </div>
          <div className="flex-1">
            <h1 className="font-outfit text-lg font-bold tracking-tight text-white">
              Multas Administrativas
            </h1>
            <p className="font-inter text-xs text-white/60">
              {codigo || "Sin código"}
              {header ? ` — ${header.nombre}` : ""}
              {header?.numDoc ? ` · Doc. ${header.numDoc}` : ""}
            </p>
          </div>
          <Link
            href="/dashboard/cobranza/multas-administrativas"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/20 px-3 py-1.5 text-[11px] font-medium text-white/80 transition hover:bg-white/10"
          >
            <ArrowLeft size={12} />
            Volver
          </Link>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setModal({});
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600"
        >
          <Plus size={12} />
          Nuevo
        </button>
        {!loading && !error && total > 0 && (
          <span className="text-xs text-slate-500">
            Se encontraron{" "}
            <span className="font-semibold text-slate-700">{total}</span>{" "}
            {total === 1 ? "multa" : "multas"}
          </span>
        )}
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
          {notice}
        </div>
      )}

      {!codigo && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
          <AlertCircle size={14} />
          Falta el código del contribuyente en la URL.
        </div>
      )}

      {codigo && loading && (
        <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-12 text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Cargando multas...
        </div>
      )}

      {codigo && !loading && error && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 py-12">
          <AlertCircle size={24} className="mb-2 text-red-400" />
          <p className="text-sm font-medium text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => void loadPage(page)}
            className="mt-3 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      )}

      {codigo && !loading && !error && rows.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white py-14">
          <p className="text-sm font-medium text-slate-500">
            No se encontraron multas administrativas
          </p>
        </div>
      )}

      {codigo && !loading && !error && rows.length > 0 && (
        <>
          <div className="animate-fade-in overflow-hidden rounded-lg border border-slate-200 shadow-sm">
            <div className="overflow-x-auto">
              <table
                className="w-full min-w-[1100px] border-collapse"
                data-testid="multas-admin-grid"
                role="grid"
              >
                <thead className="bg-gradient-to-r from-sat-navy to-[#1e3050]">
                  <tr>
                    {[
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
                      "Acciones",
                    ].map((head) => (
                      <th
                        key={head}
                        className={`border-b border-white/5 px-2 py-2 text-[9px] font-semibold uppercase text-white/90 whitespace-nowrap ${
                          head === "Acciones" ? "text-center" : "text-left"
                        }`}
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, idx) => (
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
                      <td className="max-w-[220px] truncate px-2 py-1.5 text-[10px] text-slate-600">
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
          </div>

          {totalPages > 1 && (
            <div
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-sm"
              data-testid="multas-admin-pagination"
            >
              <span className="text-xs text-slate-500">
                Mostrando{" "}
                <span className="font-semibold text-slate-700">{from}</span>
                {" – "}
                <span className="font-semibold text-slate-700">{to}</span> de{" "}
                <span className="font-semibold text-slate-700">{total}</span>{" "}
                resultados
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 disabled:opacity-40"
                  aria-label="Anterior"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 disabled:opacity-40"
                  aria-label="Siguiente"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </>
      )}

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
