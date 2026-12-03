"use client";

import { useState, useCallback } from "react";
import {
  Search,
  Printer,
  FileSpreadsheet,
  Loader2,
  Receipt,
  AlertCircle,
} from "lucide-react";
import {
  searchIngresosCoactivoAction,
  type IngresosCoactivoRow,
} from "@/actions/coactivo/ingresos-coactivo";

/** Columnas dinámicas del recordset de COACTIVO.SP_MCOSTAS (@msquery=14). */
function deriveHeaders(rows: IngresosCoactivoRow[]): string[] {
  if (rows.length === 0) return [];
  return Object.keys(rows[0]);
}

export default function IngresosCoactivoPage() {
  // Filtros (texto dd/MM/yyyy, spec S1/S5)
  const [desde, setDesde] = useState<string>("");
  const [hasta, setHasta] = useState<string>("");

  // Resultado
  const [data, setData] = useState<IngresosCoactivoRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headers = deriveHeaders(data);

  const handleProcesar = useCallback(async () => {
    if (!desde.trim() || !hasta.trim()) {
      setError("Debe completar ambas fechas (dd/MM/yyyy).");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await searchIngresosCoactivoAction({ desde: desde.trim(), hasta: hasta.trim() });
      if (res.success) {
        setData(res.data);
        setTotal(res.total);
      } else {
        setError(res.error);
        setData([]);
        setTotal(0);
      }
    } catch {
      setError("Error al procesar el reporte.");
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  const handleExportExcel = useCallback(async () => {
    if (data.length === 0) return;
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Ingresos Coactivo");
      XLSX.writeFile(wb, `ingresos-coactivo-${desde.replace(/\//g, "-")}-${hasta.replace(/\//g, "-")}.xlsx`);
    } catch {
      setError("Error al exportar a Excel.");
    }
  }, [data, desde, hasta]);

  const handleExportPdf = useCallback(async () => {
    if (data.length === 0) return;
    try {
      const cols = deriveHeaders(data);
      const body = data.map((r) => cols.map((c) => String(r[c] ?? "")));
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF({ orientation: "landscape", format: "a3" });
      doc.text("Ingresos por Coactivo", 14, 10);
      doc.text(`Periodo: ${desde} - ${hasta}`, 14, 16);
      autoTable(doc, {
        startY: 22,
        head: [cols],
        body,
        styles: { fontSize: 6 },
        headStyles: { fillColor: [30, 48, 80] },
      });
      doc.save(`ingresos-coactivo-${desde.replace(/\//g, "-")}-${hasta.replace(/\//g, "-")}.pdf`);
    } catch {
      setError("Error al exportar a PDF.");
    }
  }, [data, desde, hasta]);

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-sat-navy via-[#1b2b4a] to-slate-800 px-5 py-4 shadow-sm">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #fff 0.5px, transparent 0.5px)",
            backgroundSize: "16px 16px",
          }}
        />
        <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-white/5 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-white/15 to-white/5 backdrop-blur-sm ring-1 ring-white/10">
            <Receipt
              size={18}
              className="text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
            />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white font-outfit tracking-tight">
              Ingresos por Coactivo
            </h1>
            <p className="text-xs text-white/50 font-inter">
              Reporte de ingresos de coactivo por periodo
            </p>
          </div>
        </div>
      </div>

      {/* Formulario de Filtros */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-100">
          <div className="w-0.5 h-3.5 bg-sat-cyan rounded-full" />
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
            Filtros de búsqueda
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Fecha Desde
            </label>
            <input
              type="text"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              placeholder="dd/MM/yyyy"
              maxLength={10}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 placeholder-slate-400 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Fecha Hasta
            </label>
            <input
              type="text"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              placeholder="dd/MM/yyyy"
              maxLength={10}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 placeholder-slate-400 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
            />
          </div>

          <div className="md:col-span-6 flex items-center justify-end gap-2 pt-2 md:pt-0">
            <button
              type="button"
              onClick={handleProcesar}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 focus:outline-none disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Search size={14} />
              )}
              Procesar
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={loading || data.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer size={14} className="text-blue-600" />
              Exportar PDF
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={loading || data.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-100 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet size={14} className="text-emerald-600" />
              Exportar Excel
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-red-50 p-2 text-xs text-red-600">
            <AlertCircle size={14} />
            {error}
          </div>
        )}
      </div>

      {/* Grid de Resultados */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Receipt size={15} className="text-slate-500" />
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider font-outfit">
              Detalle de Ingresos Coactivos
            </h2>
          </div>
          {data.length > 0 && (
            <span className="text-[11px] font-medium text-slate-500">
              {total} {total === 1 ? "registro" : "registros"}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/75 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                {headers.map((h) => (
                  <th key={h} className="px-4 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td
                    colSpan={headers.length || 1}
                    className="py-12 text-center text-slate-400"
                  >
                    <Loader2 size={18} className="animate-spin mx-auto mb-2" />
                    Procesando...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={headers.length || 1}
                    className="py-12 text-center text-slate-400"
                  >
                    Sin resultados. Complete las fechas y presione Procesar.
                  </td>
                </tr>
              ) : (
                data.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    {headers.map((h) => (
                      <td key={h} className="px-4 py-2">
                        {String(row[h] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
