"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  SearchX,
  AlertCircle,
  RotateCcw,
  FolderSearch,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ReceiptText,
} from "lucide-react";
import {
  searchMultasAdministrativasAction,
  type MultasAdministrativasRow,
  type TipoBusqueda,
} from "@/actions/cobranza/multas-administrativas";
import ContribuyenteModal from "@/app/dashboard/administracion-tributaria/declaracion-jurada/contribuyente-modal";
import MultasAdministrativasModal from "./multas-admin-modal";

/** Registros por página de la grilla (igual que el legacy: 10). */
const PAGE_SIZE = 10;

function nombreCompleto(row: MultasAdministrativasRow): string {
  return [row.nombres, row.paterno, row.materno]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

const COLUMNAS: { header: string; value: (row: MultasAdministrativasRow) => string }[] = [
  { header: "Código", value: (r) => r.codigo },
  { header: "Tipo Contribuyente", value: (r) => r.tipoContribuyente },
  { header: "Tipo Documento", value: (r) => r.documento },
  { header: "N° documento", value: (r) => r.numDoc },
  { header: "Apellidos Nombres/Razón Social", value: nombreCompleto },
  { header: "Predios", value: (r) => r.predios },
  { header: "Multa Admin", value: (r) => r.multaAdmin },
];

const TIPOS: { value: TipoBusqueda; label: string }[] = [
  { value: "C", label: "Código" },
  { value: "N", label: "Nombres" },
  { value: "R", label: "Razón Social" },
  { value: "D", label: "Documento" },
];

function padCodigo(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 7);
  if (!digits) return "";
  return digits.padStart(7, "0");
}

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-700 placeholder-slate-400 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none";
const labelCls =
  "block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5 leading-none";

function TableSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
      data-testid="loading-spinner"
    >
      <div className="animate-pulse">
        <div className="border-b border-slate-200 bg-slate-100 px-3 py-2.5">
          <div className="grid grid-cols-8 gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-3 w-3/4 rounded bg-slate-200" />
            ))}
          </div>
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="border-b border-slate-100 px-3 py-3">
            <div className="grid grid-cols-8 gap-4">
              {[...Array(8)].map((_, j) => (
                <div
                  key={j}
                  className="h-3.5 rounded bg-slate-100"
                  style={{ width: "80%" }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MultasAdministrativasPage() {
  const [tipo, setTipo] = useState<TipoBusqueda>("C");
  const [codigo, setCodigo] = useState("");
  const [paterno, setPaterno] = useState("");
  const [materno, setMaterno] = useState("");
  const [nombres, setNombres] = useState("");
  const [razon, setRazon] = useState("");
  const [numDoc, setNumDoc] = useState("");

  const [data, setData] = useState<MultasAdministrativasRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Contribuyente que se abre en el modal de edición (icono del legacy "Editar Contribuyente").
  const [editContribuyente, setEditContribuyente] = useState<string | null>(
    null,
  );
  const [multasCodigo, setMultasCodigo] = useState<string | null>(null);

  const buildFilters = useCallback(
    () => ({
      tipo,
      codigo: tipo === "C" ? codigo || undefined : undefined,
      paterno: tipo === "N" ? paterno || undefined : undefined,
      materno: tipo === "N" ? materno || undefined : undefined,
      nombres: tipo === "N" ? nombres || undefined : undefined,
      razon: tipo === "R" ? razon || undefined : undefined,
      numDoc: tipo === "D" ? numDoc || undefined : undefined,
    }),
    [tipo, codigo, paterno, materno, nombres, razon, numDoc],
  );

  const runSearch = useCallback(
    async (pageNum: number, filtersToUse = buildFilters()) => {
      setPage(pageNum);
      setLoading(true);
      setError(null);
      try {
        const result = await searchMultasAdministrativasAction(
          filtersToUse,
          pageNum,
          PAGE_SIZE,
        );
        if (result.success) {
          setData(result.data);
          setTotal(result.total);
          setPage(result.page);
          setTotalPages(result.totalPages);
        } else {
          setError(result.error ?? "Error al consultar las multas administrativas");
          setData([]);
          setTotal(0);
          setTotalPages(0);
        }
      } catch {
        setError("Error de conexión con el servidor");
        setData([]);
        setTotal(0);
        setTotalPages(0);
      } finally {
        setLoading(false);
        setInitialLoading(false);
      }
    },
    [buildFilters],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      runSearch(1);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTipoChange = (nuevo: TipoBusqueda) => {
    setTipo(nuevo);
    setCodigo("");
    setPaterno("");
    setMaterno("");
    setNombres("");
    setRazon("");
    setNumDoc("");
    setData([]);
    setTotal(0);
    setTotalPages(0);
    setPage(1);
    setError(null);
  };

  const handleSearch = () => {
    const filtros = buildFilters();
    if (filtros.tipo === "C" && filtros.codigo) {
      const padded = padCodigo(filtros.codigo);
      setCodigo(padded);
      runSearch(1, { ...filtros, codigo: padded });
      return;
    }
    runSearch(1, filtros);
  };

  const handlePageChange = (nueva: number) => {
    if (nueva < 1 || nueva > totalPages) return;
    runSearch(nueva);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const renderSearchForm = () => (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-3 py-2">
        <div className="h-3.5 w-0.5 rounded-full bg-sat-cyan" />
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Criterios de búsqueda
        </span>
      </div>

      <div className="p-2.5">
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-[140px]">
            <label htmlFor="tipoBusqueda" className={labelCls}>
              Tipo Búsqueda
            </label>
            <select
              id="tipoBusqueda"
              aria-label="Tipo Búsqueda"
              value={tipo}
              onChange={(e) => handleTipoChange(e.target.value as TipoBusqueda)}
              className={inputCls}
            >
              {TIPOS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {tipo === "C" && (
            <div className="w-[150px]">
              <label htmlFor="codigo" className={labelCls}>
                Código
              </label>
              <input
                id="codigo"
                type="text"
                placeholder="Código"
                maxLength={7}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                onBlur={(e) => {
                  if (e.target.value) setCodigo(padCodigo(e.target.value));
                }}
                onKeyDown={handleKeyDown}
                className={inputCls}
              />
            </div>
          )}

          {tipo === "N" && (
            <>
              <div className="w-[220px]">
                <label htmlFor="nombres" className={labelCls}>
                  Nombres
                </label>
                <input
                  id="nombres"
                  type="text"
                  placeholder="Nombres"
                  maxLength={200}
                  value={nombres}
                  onChange={(e) => setNombres(e.target.value.toUpperCase())}
                  onKeyDown={handleKeyDown}
                  className={inputCls}
                />
              </div>
              <div className="w-[200px]">
                <label htmlFor="paterno" className={labelCls}>
                  Ap. Paterno
                </label>
                <input
                  id="paterno"
                  type="text"
                  placeholder="Ap. paterno"
                  maxLength={50}
                  value={paterno}
                  onChange={(e) => setPaterno(e.target.value.toUpperCase())}
                  onKeyDown={handleKeyDown}
                  className={inputCls}
                />
              </div>
              <div className="w-[200px]">
                <label htmlFor="materno" className={labelCls}>
                  Ap. Materno
                </label>
                <input
                  id="materno"
                  type="text"
                  placeholder="Ap. materno"
                  maxLength={50}
                  value={materno}
                  onChange={(e) => setMaterno(e.target.value.toUpperCase())}
                  onKeyDown={handleKeyDown}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {tipo === "R" && (
            <div className="w-[350px]">
              <label htmlFor="razon" className={labelCls}>
                Razón Social
              </label>
              <input
                id="razon"
                type="text"
                placeholder="Razón social"
                maxLength={200}
                value={razon}
                onChange={(e) => setRazon(e.target.value.toUpperCase())}
                onKeyDown={handleKeyDown}
                className={inputCls}
              />
            </div>
          )}

          {tipo === "D" && (
            <div className="w-[140px]">
              <label htmlFor="numDoc" className={labelCls}>
                Nro. Documento
              </label>
              <input
                id="numDoc"
                type="text"
                placeholder="DNI"
                maxLength={11}
                value={numDoc}
                onChange={(e) => setNumDoc(e.target.value)}
                onKeyDown={handleKeyDown}
                className={inputCls}
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSearch}
              className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 focus:outline-none focus:ring-2 focus:ring-sat-cyan/40 active:scale-[0.98]"
            >
              <Search size={12} />
              Buscar
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const from = (page - 1) * PAGE_SIZE + 1;
    const to = Math.min(page * PAGE_SIZE, total);
    const pages: number[] = [];
    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);
    for (let i = startPage; i <= endPage; i++) pages.push(i);

    return (
      <div
        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-sm"
        data-testid="multas-administrativas-pagination"
      >
        <span className="text-xs text-slate-500">
          Mostrando <span className="font-semibold text-slate-700">{from}</span>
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
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            aria-label="Anterior"
          >
            <ChevronLeft size={13} />
            Anterior
          </button>

          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handlePageChange(p)}
              className={`min-w-[28px] rounded-md px-2 py-1 text-xs font-medium transition ${
                p === page
                  ? "bg-sat-cyan text-white shadow-sm"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              {p}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => handlePageChange(page + 1)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            aria-label="Siguiente"
          >
            Siguiente
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    );
  };

  const renderGrid = () => (
    <div className="animate-fade-in overflow-hidden rounded-lg border border-slate-200 shadow-sm">
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[1100px] border-collapse"
          data-testid="multas-administrativas-grid"
          role="grid"
        >
          <thead className="bg-gradient-to-r from-sat-navy to-[#1e3050]">
            <tr>
              <th className="w-10 border-b border-white/5 px-2 py-2 text-left text-[9px] font-semibold uppercase text-white/90 whitespace-nowrap">
                #
              </th>
              {COLUMNAS.map((col) => (
                <th
                  key={col.header}
                  className="border-b border-white/5 px-2 py-2 text-left text-[9px] font-semibold uppercase text-white/90 whitespace-nowrap"
                >
                  {col.header}
                </th>
              ))}
              <th className="border-b border-white/5 px-2 py-2 text-center text-[9px] font-semibold uppercase text-white/90 whitespace-nowrap">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, idx) => (
              <tr
                key={`${row.codigo}-${idx}`}
                className={`transition hover:bg-slate-50 ${
                  idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                }`}
              >
                <td className="px-2 py-1.5 font-mono text-[10px] text-slate-400">
                  {(page - 1) * PAGE_SIZE + idx + 1}
                </td>
                {COLUMNAS.map((col) => (
                  <td
                    key={col.header}
                    className="max-w-[260px] truncate px-2 py-1.5 text-[10px] text-slate-600"
                    title={col.value(row)}
                  >
                    {col.value(row)}
                  </td>
                ))}
                <td className="px-2 py-1.5">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMultasCodigo(row.codigo)}
                      title="Multas Administrativas"
                      aria-label={`Multas administrativas de ${row.codigo}`}
                      className="rounded p-1 text-slate-400 transition hover:bg-sat-cyan/10 hover:text-sat-cyan focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
                    >
                      <ReceiptText size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditContribuyente(row.codigo)}
                      title="Editar Contribuyente"
                      aria-label={`Editar contribuyente ${row.codigo}`}
                      className="rounded p-1 text-slate-400 transition hover:bg-sat-cyan/10 hover:text-sat-cyan focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderEmptyState = () => (
    <div className="animate-fade-in flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white py-16">
      <div className="mb-3 rounded-full bg-slate-100 p-3">
        <SearchX size={24} className="text-slate-300" />
      </div>
      <p className="text-sm font-medium text-slate-500">
        No se encontraron contribuyentes
      </p>
      <p className="mt-1 text-xs text-slate-400">
        Intente ajustar los criterios de búsqueda
      </p>
    </div>
  );

  const renderErrorState = () => (
    <div className="animate-fade-in flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 py-16">
      <div className="mb-3 rounded-full bg-red-100 p-3">
        <AlertCircle size={24} className="text-red-400" />
      </div>
      <p className="text-sm font-medium text-red-600">{error}</p>
      <button
        type="button"
        onClick={handleSearch}
        className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400/40"
      >
        <RotateCcw size={13} />
        Reintentar
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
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
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-white/15 to-white/5 ring-1 ring-white/10 backdrop-blur-sm">
            <LayoutGrid
              size={18}
              className="text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
            />
          </div>
          <div>
            <h1 className="font-outfit text-lg font-bold tracking-tight text-white">
              Multa Administrativa
            </h1>
            <p className="font-inter text-xs text-white/50">
              Búsqueda de contribuyentes
            </p>
          </div>
        </div>
      </div>

      {renderSearchForm()}

      {!loading && !error && !initialLoading && data.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <FolderSearch size={13} className="text-slate-400" />
            <span>
              Se encontraron{" "}
              <span className="font-semibold text-slate-700">{total}</span>{" "}
              {total === 1 ? "contribuyente" : "contribuyentes"}
            </span>
          </div>
        </div>
      )}

      {loading && initialLoading && <TableSkeleton />}

      {loading && !initialLoading && (
        <div className="relative animate-fade-in">
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-white/60 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-lg">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-sat-cyan border-t-transparent" />
              <span className="text-xs font-medium text-slate-500">
                Buscando...
              </span>
            </div>
          </div>
          {renderGrid()}
        </div>
      )}

      {!loading && error && renderErrorState()}

      {!loading && !error && data.length === 0 && !initialLoading &&
        renderEmptyState()}

      {!loading && !error && data.length > 0 && (
        <>
          {renderGrid()}
          {renderPagination()}
        </>
      )}

      <ContribuyenteModal
        isOpen={editContribuyente !== null}
        codigoInicial={editContribuyente ?? undefined}
        onClose={() => setEditContribuyente(null)}
      />

      {multasCodigo && (
        <MultasAdministrativasModal
          codigo={multasCodigo}
          onClose={() => setMultasCodigo(null)}
        />
      )}
    </div>
  );
}
