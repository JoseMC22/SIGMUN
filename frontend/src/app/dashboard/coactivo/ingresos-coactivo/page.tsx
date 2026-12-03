"use client";

import { useState, useCallback } from "react";
import {
  Search,
  Printer,
  FileSpreadsheet,
  Loader2,
  Receipt,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  SearchX,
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

/** Claves que representan montos monetarios (formato S/ con 2 decimales). */
const MONETARY_KEYS = [
  "monto",
  "importe",
  "deuda",
  "insoluto",
  "total",
  "costo",
  "interes",
  "reajuste",
  "valor",
  "multa",
  "costas",
  "emision",
];

/** Claves que deben mostrarse siempre como texto, sin formato numérico. */
const TEXT_KEYS = ["tributo", "descripcion", "nombre", "codigo"];

/** Claves que representan contadores/enteros (formato miles). */
const INTEGER_KEYS = [
  "cantidad",
  "numero",
  "nro",
  "operaciones",
  "sector",
  "n_pisos",
];

function esNumerico(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function esNumericoComoString(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.trim() !== "" &&
    !Number.isNaN(Number(v.replace(/,/g, "")))
  );
}

/**
 * Formatea una celda según la heurística del nombre de columna:
 * - montos monetarios -> `S/ 1,234.56`
 * - contadores enteros -> `1,234`
 * - resto -> texto tal cual.
 */
function formatCell(header: string, value: unknown): string {
  const h = header.toLowerCase();

  // Columnas de texto puro: se devuelven tal cual, sin ningún formato numérico.
  if (TEXT_KEYS.some((k) => h.includes(k))) {
    return String(value ?? "");
  }

  const isMonetary = MONETARY_KEYS.some((k) => h.includes(k));
  const isInteger = INTEGER_KEYS.some((k) => h.includes(k));

  if (isMonetary) {
    const n = esNumerico(value) ? value : Number(String(value ?? "").replace(/,/g, ""));
    if (Number.isFinite(n)) {
      return `S/ ${n.toLocaleString("es-PE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return String(value ?? "");
  }

  if (isInteger) {
    const n = esNumerico(value) ? value : Number(String(value ?? "").replace(/,/g, ""));
    if (Number.isFinite(n)) {
      return n.toLocaleString("es-PE", { maximumFractionDigits: 0 });
    }
    return String(value ?? "");
  }

  // Valor numérico genérico (número o string numérico con decimales)
  if (esNumerico(value)) {
    if (Number.isInteger(value)) {
      return value.toLocaleString("es-PE");
    }
    return value.toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (esNumericoComoString(value)) {
    return String(value ?? "");
  }

  return String(value ?? "");
}

/** Convierte una fecha ISO (yyyy-mm-dd del input tipo calendario) a dd/MM/yyyy. */
function toDMY(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

/** Fecha actual en formato ISO local (yyyy-mm-dd). */
function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Construye la fila de total para las exportaciones:
 * - "TOTAL" en la primera columna no monetaria
 * - el importe total en la columna monetaria (si existe)
 * - el resto vacío.
 */
function buildTotalRow(
  headers: string[],
  totalImporte: number | null,
): Record<string, string | number> {
  const row: Record<string, string | number> = {};
  headers.forEach((h) => {
    row[h] = "";
  });
  const moneyKey = headers.find((h) =>
    MONETARY_KEYS.some((k) => h.toLowerCase().includes(k)),
  );
  const labelKey = headers.find((h) => h !== moneyKey) ?? headers[0];
  if (labelKey) row[labelKey] = "TOTAL";
  if (moneyKey && totalImporte !== null) row[moneyKey] = totalImporte;
  return row;
}

export default function IngresosCoactivoPage() {
  // Filtros (input tipo calendario: estado en yyyy-mm-dd)
  const [desde, setDesde] = useState<string>(todayISO());
  const [hasta, setHasta] = useState<string>(todayISO());

  // Resultado
  const [data, setData] = useState<IngresosCoactivoRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalImporte, setTotalImporte] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<null | "excel" | "pdf">(null);
  const [error, setError] = useState<string | null>(null);

  const headers = deriveHeaders(data);

  const runSearch = useCallback(
    async (pageToLoad: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await searchIngresosCoactivoAction({
          desde: toDMY(desde),
          hasta: toDMY(hasta),
          page: pageToLoad,
          pageSize,
        });
        if (res.success) {
          setData(res.data);
          setTotal(res.total);
          setTotalImporte(res.totalImporte);
          setPage(res.page);
          setTotalPages(res.totalPages);
        } else {
          setError(res.error);
          setData([]);
          setTotal(0);
          setTotalImporte(null);
          setTotalPages(0);
        }
      } catch {
        setError("Error al procesar el reporte.");
        setData([]);
        setTotal(0);
        setTotalImporte(null);
        setTotalPages(0);
      } finally {
        setLoading(false);
      }
    },
    [desde, hasta, pageSize],
  );

  const handleProcesar = useCallback(() => {
    if (!desde || !hasta) {
      setError("Debe completar ambas fechas.");
      return;
    }
    void runSearch(1);
  }, [desde, hasta, runSearch]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    void runSearch(newPage);
  };

  /** Trae TODOS los registros del reporte (sin paginar) para exportar. */
  const fetchAllRecords = useCallback(async (): Promise<IngresosCoactivoRow[]> => {
    if (total > 0 && data.length < total) {
      const res = await searchIngresosCoactivoAction({
        desde: toDMY(desde),
        hasta: toDMY(hasta),
        page: 1,
        pageSize: Math.max(total, 1),
      });
      if (res.success) return res.data;
      throw new Error(res.error || "No se pudo obtener el reporte completo");
    }
    return data;
  }, [total, data, desde, hasta]);

  const handleExportExcel = useCallback(async () => {
    if (data.length === 0 || exporting) return;
    setExporting("excel");
    try {
      const all = await fetchAllRecords();
      const cols = deriveHeaders(all);
      const rowsWithTotal = [...all, buildTotalRow(cols, totalImporte)];
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(rowsWithTotal, { header: cols });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Ingresos Coactivo");
      XLSX.writeFile(wb, `ingresos-coactivo-${desde}-${hasta}.xlsx`);
    } catch {
      setError("Error al exportar a Excel.");
    } finally {
      setExporting(null);
    }
  }, [data.length, exporting, fetchAllRecords, desde, hasta, totalImporte]);

  const handleExportPdf = useCallback(async () => {
    if (data.length === 0 || exporting) return;
    setExporting("pdf");
    try {
      const all = await fetchAllRecords();
      const cols = deriveHeaders(all);
      const moneyCols = cols.filter((c) =>
        MONETARY_KEYS.some((k) => c.toLowerCase().includes(k)),
      );

      const formatMoney = (v: unknown): string => {
        const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
        if (!Number.isFinite(n)) return String(v ?? "");
        return n.toLocaleString("es-PE", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
      };

      const body = all.map((r) =>
        cols.map((c) => (moneyCols.includes(c) ? formatMoney(r[c]) : String(r[c] ?? ""))),
      );

      if (totalImporte !== null) {
        const totalRow = buildTotalRow(cols, totalImporte);
        body.push(
          cols.map((c) => {
            const v = totalRow[c];
            if (typeof v === "number") return formatMoney(v);
            return String(v ?? "");
          }),
        );
      }

      const columnStyles: Record<
        number,
        { halign?: "right"; cellWidth?: number; overflow?: "linebreak" }
      > = {};
      cols.forEach((c, i) => {
        const h = c.toLowerCase();
        const style: { halign?: "right"; cellWidth?: number; overflow?: "linebreak" } =
          {};

        if (moneyCols.includes(c)) style.halign = "right";

        // Columnas reducidas a la mitad de su ancho para ceder espacio a "concepto".
        if (["anno", "anio", "año", "year"].some((k) => h.includes(k))) {
          style.cellWidth = 16;
        } else if (h.includes("mes") || h.includes("periodo")) {
          style.cellWidth = 16;
        } else if (h.includes("tributo")) {
          style.cellWidth = 20;
        } else if (h.includes("total")) {
          style.cellWidth = 24;
        } else if (["concepto", "descripcion", "detalle"].some((k) => h.includes(k))) {
          style.cellWidth = 100;
          style.overflow = "linebreak";
        }

        columnStyles[i] = style;
      });

      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF({ orientation: "portrait", format: "a4" });
      doc.text("Ingresos por Coactivo", 14, 10);
      doc.text(`Periodo: ${toDMY(desde)} - ${toDMY(hasta)}`, 14, 16);
      autoTable(doc, {
        startY: 22,
        head: [cols],
        body,
        styles: { fontSize: 6, overflow: "linebreak" },
        headStyles: { fillColor: [30, 48, 80] },
        columnStyles,
      });
      doc.save(`ingresos-coactivo-${desde}-${hasta}.pdf`);
    } catch {
      setError("Error al exportar a PDF.");
    } finally {
      setExporting(null);
    }
  }, [data.length, exporting, fetchAllRecords, desde, hasta, totalImporte]);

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
          <div className="md:col-span-2">
            <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Fecha Desde
            </label>
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="w-full max-w-[150px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Fecha Hasta
            </label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="w-full max-w-[150px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none"
            />
          </div>

          <div className="md:col-span-8 flex items-center justify-end gap-2 pt-2 md:pt-0">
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
              disabled={loading || data.length === 0 || exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {exporting === "pdf" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Printer size={14} className="text-blue-600" />
              )}
              {exporting === "pdf" ? "Procesando..." : "Exportar PDF"}
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={loading || data.length === 0 || exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-100 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {exporting === "excel" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <FileSpreadsheet size={14} className="text-emerald-600" />
              )}
              {exporting === "excel" ? "Procesando..." : "Exportar Excel"}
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
        <div className="grid grid-cols-3 items-center px-4 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Receipt size={15} className="text-slate-500" />
            <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider font-outfit">
              Detalle de Ingresos Coactivos
            </h2>
          </div>
          <div className="text-center">
            {totalImporte !== null && (
              <span className="text-[11px] font-bold text-sat-navy">
                Total: S/{" "}
                {totalImporte.toLocaleString("es-PE", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            )}
          </div>
          <div className="text-right">
            <span className="text-[11px] font-medium text-slate-500">
              {total} {total === 1 ? "registro" : "registros"}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-gradient-to-r from-sat-navy to-[#1e3050] text-white/90">
              <tr>
                <th className="px-3 py-2.5 text-center w-12 font-semibold">#</th>
                {headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={headers.length + 1}
                    className="py-16 text-center text-slate-400"
                  >
                    <Loader2 size={20} className="animate-spin inline mr-2 text-sat-cyan" />
                    Procesando...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={headers.length + 1}
                    className="py-16 text-center text-slate-400 italic"
                  >
                    <SearchX size={28} className="inline mr-2 text-slate-300" />
                    Sin resultados. Complete las fechas y presione Procesar.
                  </td>
                </tr>
              ) : (
                data.map((row, i) => (
                  <tr
                    key={i}
                    className={`transition hover:bg-sky-50/50 ${
                      i % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                    }`}
                  >
                    <td className="px-3 py-2 text-center text-slate-500 font-mono text-[11px]">
                      {(page - 1) * pageSize + i + 1}
                    </td>
                    {headers.map((h) => {
                      const isMonetary = MONETARY_KEYS.some((k) =>
                        h.toLowerCase().includes(k),
                      );
                      return (
                        <td
                          key={h}
                          className={`px-3 py-2 ${
                            isMonetary
                              ? "text-right font-mono font-semibold text-sat-navy"
                              : "text-slate-600"
                          }`}
                        >
                          {formatCell(h, row[h])}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-2.5 text-xs">
            <span className="text-slate-500">
              Página <strong className="text-slate-800">{page}</strong> de{" "}
              <strong className="text-slate-800">{totalPages}</strong> ·{" "}
              <strong className="text-slate-800">{total.toLocaleString()}</strong>{" "}
              registros
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => handlePageChange(page - 1)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition"
              >
                <ChevronLeft size={13} /> Anterior
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => handlePageChange(page + 1)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition"
              >
                Siguiente <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
