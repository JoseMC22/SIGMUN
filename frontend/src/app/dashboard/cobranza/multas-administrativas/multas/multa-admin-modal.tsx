"use client";

import { useState, useEffect, useCallback } from "react";
import { X, Loader2, Save, AlertCircle } from "lucide-react";
import {
  getCombosMultaAdminAction,
  getDetalleInfraccionAdminAction,
  getDetalleMultaAdminAction,
  getTiposInfraccionAdminAction,
  getUitAdminAction,
  grabarMultaAdminAction,
  type GrabarMultaAdminInput,
  type MultaAdminComboOption,
} from "@/actions/cobranza/multas-administrativas";
import { fetchPcName, getPcName, getStoredUser } from "@/lib/api";

interface Props {
  codigo: string;
  idTipocontri: string;
  numeroMulta?: string;
  onClose: () => void;
  onSaved: () => void;
}

const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-700 transition focus:border-sat-cyan focus:ring-2 focus:ring-sat-cyan/20 focus:outline-none";
const labelCls =
  "block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5 leading-none";

/** dd/mm/yyyy (o ISO) → YYYY-MM-DD para los inputs date. */
function toIsoDate(value: string): string {
  if (!value) return "";
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "";
}

function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const money = (value: number) =>
  value.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function esValorizacion(codigoInfraccion: string): boolean {
  return (
    codigoInfraccion.startsWith("07URB:1:102") ||
    codigoInfraccion.startsWith("07URB:1:103") ||
    codigoInfraccion.startsWith("07URB:1:104")
  );
}

/** Compara codigos `area:tipo:cod:adicional:codAplicacion:factor` ignorando formato del factor. */
function mismoDetalleInfraccion(a: string, b: string): boolean {
  if (a === b) return true;
  const pa = a.split(":");
  const pb = b.split(":");
  if (pa.length !== pb.length || pa.length < 6) return false;
  return (
    pa.slice(0, 5).every((part, i) => part === pb[i]) &&
    Number(pa[5]) === Number(pb[5])
  );
}

export default function MultaAdminModal({
  codigo,
  idTipocontri,
  numeroMulta,
  onClose,
  onSaved,
}: Props) {
  const esEdicion = Boolean(numeroMulta);

  const [autoridades, setAutoridades] = useState<MultaAdminComboOption[]>([]);
  const [estados, setEstados] = useState<MultaAdminComboOption[]>([]);
  const [areas, setAreas] = useState<MultaAdminComboOption[]>([]);
  const [tipos, setTipos] = useState<MultaAdminComboOption[]>([]);
  const [detalles, setDetalles] = useState<MultaAdminComboOption[]>([]);

  const [codigoAutoridadMunicipal, setCodigoAutoridadMunicipal] = useState("");
  const [fechaMulta, setFechaMulta] = useState(todayIso());
  const [fechaNotificacion, setFechaNotificacion] = useState("");
  const [antecedente, setAntecedente] = useState("");
  const [preimpreso, setPreimpreso] = useState("");
  const [annoArea, setAnnoArea] = useState("");
  const [codigoArea, setCodigoArea] = useState("");
  const [tipoInfraccion, setTipoInfraccion] = useState("");
  const [codigoInfraccion, setCodigoInfraccion] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [base, setBase] = useState(0);
  const [factor, setFactor] = useState(0);
  const [estado, setEstado] = useState("");
  const [glosa, setGlosa] = useState("");
  const [presentaResolucion, setPresentaResolucion] = useState(false);
  const [fechaResolucion, setFechaResolucion] = useState("");
  const [nResolucion, setNResolucion] = useState("");
  const [glosaNotificacion, setGlosaNotificacion] = useState("");
  const [esGuardiania, setEsGuardiania] = useState(false);
  const [vehiculo, setVehiculo] = useState<"" | "M" | "C">("");
  const [diasInternado, setDiasInternado] = useState("0");
  const [valorConstruccion, setValorConstruccion] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valorDia = vehiculo === "M" ? 15 : vehiculo === "C" ? 10 : 0;
  const esVal = !esGuardiania && esValorizacion(codigoInfraccion);
  const montoCalculado = esVal
    ? (Number(valorConstruccion || 0) * factor) / 100
    : (factor * base * Number(cantidad || 0)) / 100;
  const montoInternamiento = Number(diasInternado || 0) * valorDia;

  const cargarTipos = useCallback(
    async (area: string, anno: string): Promise<MultaAdminComboOption[]> => {
      const res = await getTiposInfraccionAdminAction(area, anno);
      const list = res.success ? res.data : [];
      setTipos(list);
      return list;
    },
    [],
  );

  const cargarDetalles = useCallback(
    async (
      area: string,
      tipo: string,
      anno: string,
    ): Promise<MultaAdminComboOption[]> => {
      if (!tipo) {
        setDetalles([]);
        return [];
      }
      const res = await getDetalleInfraccionAdminAction(
        area,
        tipo,
        anno,
        idTipocontri,
      );
      const list = res.success ? res.data : [];
      setDetalles(list);
      return list;
    },
    [idTipocontri],
  );

  // Carga inicial de combos y (en edicion) del detalle.
  useEffect(() => {
    let cancelled = false;

    const cargar = async () => {
      const combos = await getCombosMultaAdminAction();
      if (cancelled) return;
      if (combos.success) {
        setAutoridades(combos.data.autoridades);
        setEstados(combos.data.estados);
        setAreas(combos.data.areas);
      }

      if (numeroMulta) {
        const det = await getDetalleMultaAdminAction(codigo, numeroMulta);
        if (cancelled) return;
        if (det.success) {
          const d = det.data;
          setCodigoAutoridadMunicipal(d.codigoAutoridadMunicipal);
          setFechaMulta(toIsoDate(d.fechaMulta));
          setFechaNotificacion(toIsoDate(d.fechaNotificacion));
          setAntecedente(d.antecedente);
          setPreimpreso(d.preimpreso);
          setAnnoArea(d.annoArea);
          setCodigoArea(d.codigoArea);
          setCantidad(String(d.cantidad || 1));
          setBase(d.base);
          setFactor(d.factor);
          setEstado(d.estado);
          setGlosa(d.glosa);
          setPresentaResolucion(d.eResolucion === "1");
          setFechaResolucion(toIsoDate(d.fechaNotificacionResolucion));
          setNResolucion(d.nResolucion);
          setGlosaNotificacion(d.glosaNotificacion);
          const veh = d.vehiculo.trim();
          if (veh === "M" || veh === "C") {
            setEsGuardiania(true);
            setVehiculo(veh);
            setDiasInternado(String(Number(d.base || 0)));
          }

          let detalleValue = `${d.codigoArea}:${d.tipoInfraccion}:${d.codigoInfraccion}:${d.codigoAdicional}:1:${d.factor.toFixed(2)}`;
          if (d.codigoArea) {
            const tipoOptions = await cargarTipos(d.codigoArea, d.annoArea);
            if (d.tipoInfraccion) {
              // Legacy: la opcion de Tipo tiene valor `area:tipo` (ej. 02SAL:1).
              const tipoValue =
                tipoOptions.find(
                  (o) =>
                    o.value === d.tipoInfraccion ||
                    o.value.endsWith(`:${d.tipoInfraccion}`),
                )?.value ??
                (d.tipoInfraccion.includes(":")
                  ? d.tipoInfraccion
                  : `${d.codigoArea}:${d.tipoInfraccion}`);
              setTipoInfraccion(tipoValue);
              const detalleOptions = await cargarDetalles(
                d.codigoArea,
                tipoValue,
                d.annoArea,
              );
              const match = detalleOptions.find(
                (o) =>
                  o.value === detalleValue ||
                  mismoDetalleInfraccion(o.value, detalleValue),
              );
              if (match) detalleValue = match.value;
            }
          }
          if (cancelled) return;
          setCodigoInfraccion(detalleValue);
        } else {
          setError(det.error);
        }
      }
      if (!cancelled) setLoading(false);
    };

    void cargar();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo, numeroMulta]);

  // UIT del anio de la fecha de imposicion (base de calculo por defecto).
  useEffect(() => {
    if (esEdicion || !fechaMulta) return;
    let cancelled = false;
    const anno = fechaMulta.slice(0, 4);
    const t = setTimeout(() => {
      void getUitAdminAction(anno).then((res) => {
        if (!cancelled && res.success) setBase(res.data);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [fechaMulta, esEdicion]);

  // En edicion, si el detalle no matchea exactamente (p.ej. factor 5 vs 5.00)
  // se agrega la opcion sintetica para que el select muestre la infraccion.
  const detallesConSeleccion =
    esEdicion &&
    codigoInfraccion &&
    !detalles.some((o) => mismoDetalleInfraccion(o.value, codigoInfraccion))
      ? [
          { value: codigoInfraccion, label: codigoInfraccion },
          ...detalles,
        ]
      : detalles;

  const handleAreaChange = async (value: string) => {
    setCodigoArea(value);
    setTipoInfraccion("");
    setCodigoInfraccion("");
    setFactor(0);
    setDetalles([]);
    if (value) await cargarTipos(value, annoArea);
  };

  const handleTipoChange = async (value: string) => {
    setTipoInfraccion(value);
    setCodigoInfraccion("");
    setFactor(0);
    if (value) await cargarDetalles(codigoArea, value, annoArea);
    else setDetalles([]);
  };

  const handleInfraccionChange = (value: string) => {
    setCodigoInfraccion(value);
    const parts = value.split(":");
    const f = Number(parts[5]);
    setFactor(Number.isFinite(f) ? f : 0);
  };

  const handleVehiculo = (value: "M" | "C") => {
    setVehiculo(value);
    setDiasInternado("0");
  };

  const handleSave = async () => {
    setError(null);
    if (!codigoAutoridadMunicipal) {
      setError("Seleccione una autoridad");
      return;
    }
    if (!fechaMulta) {
      setError("Ingrese la fecha de imposicion");
      return;
    }
    if (!preimpreso.trim()) {
      setError("Ingrese el preimpreso");
      return;
    }
    if (!estado) {
      setError("Seleccione el estado");
      return;
    }
    if (esGuardiania) {
      if (!vehiculo) {
        setError("Seleccione el vehiculo");
        return;
      }
      if (Number(diasInternado) <= 0) {
        setError("Ingrese los dias internados");
        return;
      }
    } else if (codigoInfraccion.split(":").length < 4) {
      setError("Seleccione la infraccion");
      return;
    }
    if (presentaResolucion) {
      if (!fechaResolucion) {
        setError("Ingrese la fecha de la resolucion");
        return;
      }
      if (!nResolucion.trim()) {
        setError("Ingrese el numero de resolucion");
        return;
      }
      if (!glosaNotificacion.trim()) {
        setError("Ingrese la glosa de la resolucion");
        return;
      }
    }

    const operador = getStoredUser()?.username ?? "";
    const estacion = getPcName() || (await fetchPcName()) || "";

    const payload: GrabarMultaAdminInput = {
      codigo,
      numeroMulta: esEdicion ? numeroMulta : "",
      codigoAutoridadMunicipal,
      fechaMulta,
      fechaNotificacion,
      antecedente,
      preimpreso,
      annoArea,
      codigoArea: esGuardiania ? "" : codigoArea,
      codigoInfraccion: esGuardiania ? "" : codigoInfraccion,
      cantidad: esGuardiania ? 1 : Number(cantidad || 1),
      base: esGuardiania
        ? Number(diasInternado || 0)
        : esVal
          ? Number(valorConstruccion || 0)
          : base,
      factor: esGuardiania ? valorDia : factor,
      montoTotal: esGuardiania
        ? montoInternamiento
        : Number(montoCalculado.toFixed(2)),
      estado,
      glosa,
      presentaResolucion,
      fechaResolucion: presentaResolucion ? fechaResolucion : "",
      nResolucion: presentaResolucion ? nResolucion : "",
      glosaNotificacion: presentaResolucion ? glosaNotificacion : "",
      esGuardiania,
      vehiculo: esGuardiania ? vehiculo : "",
      diasInternado: Number(diasInternado || 0),
      valorDia,
      montoInternamiento: Number(montoInternamiento.toFixed(2)),
      operador,
      estacion,
    };

    setSaving(true);
    const result = await grabarMultaAdminAction(payload);
    setSaving(false);
    if (result.success) onSaved();
    else setError(result.error ?? "No se pudo grabar la multa");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Multa administrativa"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">
            {esEdicion
              ? `Editar Multa Administrativa — ${numeroMulta}`
              : "Nueva Multa Administrativa"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cargando...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <div>
                  <label htmlFor="autoridad" className={labelCls}>
                    Autoridad Municipal
                  </label>
                  <select
                    id="autoridad"
                    value={codigoAutoridadMunicipal}
                    onChange={(e) =>
                      setCodigoAutoridadMunicipal(e.target.value)
                    }
                    className={inputCls}
                  >
                    <option value="">[Seleccione]</option>
                    {autoridades.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fechaMulta" className={labelCls}>
                    Fecha de Imposición
                  </label>
                  <input
                    id="fechaMulta"
                    type="date"
                    value={fechaMulta}
                    onChange={(e) => setFechaMulta(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="fechaNotificacion" className={labelCls}>
                    Fecha de Notificación
                  </label>
                  <input
                    id="fechaNotificacion"
                    type="date"
                    value={fechaNotificacion}
                    onChange={(e) => setFechaNotificacion(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="antecedente" className={labelCls}>
                    Antecedente
                  </label>
                  <input
                    id="antecedente"
                    type="text"
                    maxLength={50}
                    value={antecedente}
                    onChange={(e) => setAntecedente(e.target.value.toUpperCase())}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="preimpreso" className={labelCls}>
                    Preimpreso
                  </label>
                  <input
                    id="preimpreso"
                    type="text"
                    value={preimpreso}
                    onChange={(e) => setPreimpreso(e.target.value.toUpperCase())}
                    className={inputCls}
                  />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-600">
                    <input
                      id="esGuardiania"
                      type="checkbox"
                      checked={esGuardiania}
                      onChange={(e) => {
                        setEsGuardiania(e.target.checked);
                        if (!e.target.checked) setVehiculo("");
                      }}
                    />
                    Guardianía
                  </label>
                </div>
              </div>

              {esGuardiania ? (
                <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-2 md:grid-cols-4">
                  <div>
                    <span className={labelCls}>Vehículo</span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="radio"
                          name="vehiculo"
                          checked={vehiculo === "M"}
                          onChange={() => handleVehiculo("M")}
                        />
                        Mototaxi
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="radio"
                          name="vehiculo"
                          checked={vehiculo === "C"}
                          onChange={() => handleVehiculo("C")}
                        />
                        Carreta
                      </label>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="diasInternado" className={labelCls}>
                      Días Internados
                    </label>
                    <input
                      id="diasInternado"
                      type="number"
                      min={0}
                      value={diasInternado}
                      onChange={(e) => setDiasInternado(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Valor Día</span>
                    <input
                      readOnly
                      value={money(valorDia)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Monto Internamiento</span>
                    <input
                      readOnly
                      value={money(montoInternamiento)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <div>
                    <label htmlFor="area" className={labelCls}>
                      Infracción (Área)
                    </label>
                    <select
                      id="area"
                      value={codigoArea}
                      onChange={(e) => void handleAreaChange(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Seleccione...</option>
                      {areas.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tipoInfraccion" className={labelCls}>
                      Tipo
                    </label>
                    <select
                      id="tipoInfraccion"
                      value={tipoInfraccion}
                      onChange={(e) => void handleTipoChange(e.target.value)}
                      className={inputCls}
                      disabled={!codigoArea}
                    >
                      <option value="">Seleccione...</option>
                      {tipos.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="codigoInfraccion" className={labelCls}>
                      Detalle
                    </label>
                    <select
                      id="codigoInfraccion"
                      value={codigoInfraccion}
                      onChange={(e) =>
                        handleInfraccionChange(e.target.value)
                      }
                      className={inputCls}
                      disabled={!tipoInfraccion}
                    >
                      <option value="">Seleccione...</option>
                      {detallesConSeleccion.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {esVal && (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <div>
                    <label htmlFor="valorConstruccion" className={labelCls}>
                      Valor de la Construcción
                    </label>
                    <input
                      id="valorConstruccion"
                      type="number"
                      min={0}
                      value={valorConstruccion}
                      onChange={(e) => setValorConstruccion(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Factor (%)</span>
                    <input
                      readOnly
                      value={factor.toFixed(2)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Monto Valorización</span>
                    <input
                      readOnly
                      value={money(montoCalculado)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                </div>
              )}

              {!esGuardiania && !esVal && (
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <div>
                    <label htmlFor="cantidad" className={labelCls}>
                      Cantidad
                    </label>
                    <input
                      id="cantidad"
                      type="number"
                      min={1}
                      value={cantidad}
                      onChange={(e) => setCantidad(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Base de Cálculo</span>
                    <input
                      readOnly
                      value={money(base)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Factor (%)</span>
                    <input
                      readOnly
                      value={factor.toFixed(2)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <span className={labelCls}>Monto de la Multa</span>
                    <input
                      readOnly
                      value={money(montoCalculado)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <div>
                  <label htmlFor="estado" className={labelCls}>
                    Estado
                  </label>
                  <select
                    id="estado"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">[Seleccione]</option>
                    {estados
                      .filter((o) => esEdicion || o.value !== "3")
                      .map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="glosa" className={labelCls}>
                    Observaciones
                  </label>
                  <input
                    id="glosa"
                    type="text"
                    maxLength={200}
                    value={glosa}
                    onChange={(e) => setGlosa(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="rounded-md border border-slate-200 p-2">
                <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-600">
                  <input
                    id="presentaResolucion"
                    type="checkbox"
                    checked={presentaResolucion}
                    onChange={(e) => setPresentaResolucion(e.target.checked)}
                  />
                  Presenta Resolución de Gerencia Municipal
                </label>

                {presentaResolucion && (
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
                    <div>
                      <label htmlFor="fechaResolucion" className={labelCls}>
                        Fecha Resolución
                      </label>
                      <input
                        id="fechaResolucion"
                        type="date"
                        value={fechaResolucion}
                        onChange={(e) => setFechaResolucion(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="nResolucion" className={labelCls}>
                        N° de Resolución
                      </label>
                      <input
                        id="nResolucion"
                        type="text"
                        value={nResolucion}
                        onChange={(e) =>
                          setNResolucion(e.target.value.toUpperCase())
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="glosaNotificacion" className={labelCls}>
                        Observaciones
                      </label>
                      <input
                        id="glosaNotificacion"
                        type="text"
                        value={glosaNotificacion}
                        onChange={(e) => setGlosaNotificacion(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">
                  <AlertCircle size={13} />
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Salir
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-cyan-600 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Save size={12} />
            )}
            {saving ? "Grabando..." : "Grabar"}
          </button>
        </div>
      </div>
    </div>
  );
}
