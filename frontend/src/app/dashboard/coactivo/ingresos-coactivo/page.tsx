"use client";

import { useState, useEffect } from "react";
import { Search, Printer, FileSpreadsheet, Loader2, Receipt, SearchX, AlertCircle } from "lucide-react";
import {
  searchIngresosCoactivoAction,
  type SearchIngresosCoactivoDto,
} from "@/actions/coactivo/ingresos-coactivo";
import { exportReporteIngresosCoactivoExcel } from "./export-excel";
import { exportReporteIngresosCoactivoPdf } from "./export-pdf";
import ReporteViewerModal from "@/components/reportes/reporte-viewer-modal";
import { exportFilePdf } from "@/lib/reportes/reporte-service";
import { usePathname } from "next/navigation";

export default function ReporteIngresosCoactivoPage() {
  // Filtros
  const desde = useState<string>("01/01/2024");
  const [hasta, setHasta] = useState<string>("31/12/2024");

  // Grid
  const [data, setData] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  // Visor / impresión
  const [reportePdf, setReportePdf] = useState<Blob | null>(null);
  const [mostrarVisor, setMostrarVisor] = useState(false);

  const pathname = usePathname();

  const handleBuscar = async () => {
    if (!desde || !hasta) {
      setError("Debe completar ambas fechas");
      return;
    }
    setLoading(true);
    setError(null);
    setSucceeded(false);
    try {
      const res = await searchIngresosCoactivoAction({ desde, hasta });
      if (res.success) {
        setData(res.data.data);
        setTotal(res.data.total);
        setSucceeded(true);
      } else {
        setError(res.error);
        setData([]);
      }
    } catch (err: any) {
      setError(err?.message ?? "Ocurrió un error al buscar.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (!desde || !hasta) {
      setError("Debe completar ambas fechas");
      return;
    }
    setLoading(true);
    try {
      await exportReporteIngresosCoactivoExcel({ desde, hasta, data: data, total: total });
      setLoading(false);
    } catch (err: any) {
      setError(err?.message ?? "Error al exportar Excel");
      setLoading(false);
    }
  };

  const handleExportPdf = async () => {
    if (!desde || !hasta) {
      setError("Debe completar ambas fechas");
      return;
    }
    setLoading(true);
    try {
      const pdfBlob = await exportReporteIngresosCoactivoPdf({ desde, hasta, data: data, total });
      setReportePdf(pdfBlob);
      setMostrarVisor(true);
      setLoading(false);
    } catch (err: any) {
      setError(err?.message ?? "Error al generar PDF");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (data.length === 0 && !succeeded) {
      setError("No se encontraron registros para las fechas indicadas.");
    }
  }, [data.length, succeeded]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-sat-navy via-[#1b2b4a] to-slate-800 px-5 py-4 shadow-sm">
        <div className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "radial-gradient(circle, #fff 0.5px, transparent 0.5px)", backgroundSize: "16px 16px" }} />
        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-white/15 to-white/5 backdrop-blur-sm ring-1 ring-white/10">
            <FileText size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white font-outfit tracking-tight">
              Ingresos por Coactivo
            </h1>
            <p className="text-xs text-white/50 font-inter">
              Consulta de cargos coactivos por periodo
            </p>
          </div>
        </div>
      </div>

      {/* Formulario y Resultados */}
      <div className="p-4 space-y-4">
        {/* Filtros */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-600 uppercase tracking-wider mb-1">Fecha desde</label>
              <input
                type="text"
                value Desde="${desde}"
                onChange={(e) => setDesde(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-700 placeholder-slate-400 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
                placeholder="dd/MM/yyyy"
                maxLength="10"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 uppercase tracking-wider mb-1">Fecha hasta</label>
              <input
                type="text"
                value Hasta="${hasta}"
                onChange={(e) => setHasta(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-700 placeholder-slate-400 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
                placeholder="dd/MM/yyyy"
                maxLength="10"
              />
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={handleBuscar}
              className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <Search size={13} /> Procesar
            </button>
            {succeeded && (
              <>
                <span className="text-sm text-slate-500">
                  Mostrando {total} registros
                </span>
              </>
            )}
          </div>
        </div>

        {/* Errores */}
        {!loading && error && (
          <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-600">
            <AlertCircle size={13} className="mr-1" /> {error}
          </div>
        )}

        {/* Tabla dinámica */}
        {!loading && data.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-slate-200 bg-white shadow-sm">
            <table className="w-full table-fixed text-sm text-slate-600">
              <thead className="bg-gradient-to-r from-sat-navy to-[#1e3050] text-[11px] font-semibold text-white/90 uppercase">
                <tr>
                  {Object.keys(data[0] ?? {}).map((key) => (
                    <th key={key} className="px-3 py-2 border-r border-white/5">
                      {key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row, rowIdx) => (
                  <tr key={rowIdx} className={`border-b ${rowIdx % 2 === 0 ? "bg-white" : "bg-slate-50/40"}`}>
                    {Object.values(row).map((cell, cellIdx) => (
                      <td key={cellIdx} className="px-3 py-1.5 border-r border-gray-200">
                        {String(cell ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Sin datos */}
        {!loading && data.length === 0 && !succeeded && (
          <p className="text-sm text-slate-500">
            No se encontraron registros para las fechas indicadas.
          </p>
        )}

        {/* Botones de exportación */}
        {!loading && data.length > 0 && (
          <div className="flex gap-2 pt-3">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
            >
              <FileSpreadsheet size={13} /> Exportar Excel
            </button>
            <button
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-md border border-sat-cyan bg-white px-3.5 py-1.5 text-[11px] font-medium text-sat-cyan hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
            >
              <Printer size={13} /> Exportar PDF
            </button>
          </div>
        )}

        {/* Visor PDF si ya se generó */}
        {reportePdf && mostrarVisor && (
          <ReporteViewerModal
            title="Reporte de Ingresos por Coactivo"
            pdfBlob={reportePdf}
            onClose={() => setMostrarVisor(false)}
          />
        )}
      </div>
    </div>
  );
}
