// ── SP result interfaces ──

export interface SpMContribuyenteRow {
  codigo: string;
  id_pers: string;
  id_docu: string;
  num_doc: string;
  nombres: string;
  paterno: string;
  materno: string;
  id_dist: string;
  tipourb: string;
  des_urb: string;
  tipovia: string;
  des_via: string;
  id_zona: string;
  id_urba: string;
  id_via: string;
  referencia: string;
  manzana: string;
  lote: string;
  sub_lote: string;
  numero: string;
  departam: string;
  nestado: number;
  operador: string;
  estacion: string;
  fech_ing: string;
  documento: string;
  codpos: string;
  DireFis: string;
  tipo_detalle: string;
  Gestion: string;
  ROW: number;
}

// ── SP result for busc=14 (Direccion/Predio mode) ──

export interface SpMContribuyenteDireccionRow {
  codigo: string;
  nombre: string;
  cod_pred: string;
  anexo: string;
  sub_anexo: string;
  direcion: string;
  ROW: number;
}

// ── SP result for busc=18 (Placa mode) ──

export interface SpMContribuyentePlacaRow {
  ROW: number;
  codigo: string;
  nomcontrib: string;
  nro_documento: string;
  DireFis: string;
  placa: string;
  ord: string;
}

// ── Domain types ──

export interface ContribuyenteListItem {
  codigo: string;
  tipoDetalle: string;
  gestion: string;
  nombresCompletos: string;
  numDoc: string;
  direFis: string;
  row: number;
}

export interface ContribuyenteDireccionItem {
  codigo: string;
  nombre: string;
  codPred: string;
  anexo: string;
  subAnexo: string;
  direccion: string;
  row: number;
}

export interface ContribuyentePlacaItem {
  codigo: string;
  nombresCompletos: string;
  numDoc: string;
  direFis: string;
  placa: string;
  row: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ── Combo option types (para el modal de registro) ──

/** Tipo de documento — id_doc "01/8" => value="01", maxDigits=8 */
export interface TipoDocumentoOption {
  value: string;
  maxDigits: number;
  label: string;
}

export interface TipoContribuyenteOption {
  value: string;
  label: string;
}

export interface SubTipoContribuyenteOption {
  value: string;
  label: string;
}

export interface DistritoOption {
  value: string;
  label: string;
}

// ── SP_vw_Mvias types (búsqueda de vías) ──

export interface SpMviaRow {
  cod_via: string;
  id_zona: string;
  nom_zona: string;
  id_urba: string;
  nombabr: string;
  nombres: string;
  tipoabr: string;
  nombre_via: string;
  arancel: string;
  vcuadra: string;
  lado_via: string;
  ROW: number;
}

export interface MviaItem {
  codVia: string;
  idZona: string;
  zona: string;
  idUrba: string;
  urbanizacion: string;
  via: string;
  nCuadra: string;
  nLado: string;
  arancel: string;
}

// ── SP result for busc=26 (Buscar contribuyente por nº documento) ──

export interface SpMBuscarContribuyenteRow {
  nombres: string;
  paterno: string;
  materno: string;
  codigo: string;
  correo_e: string;
  num_doc: string;
}

export interface BuscarContribuyenteResult {
  encontrado: boolean;
  nombres: string;
  paterno: string;
  materno: string;
  codigo: string;
  correo_e: string;
  num_doc: string;
}

// ── SP result for busc=25 (Validar si debe agregar representante) ──

export interface ValidarRepresentanteResult {
  debeAgregarRepresentante: boolean;
}

// ── SP result for busc=1 (Guardar contribuyente) ──

export interface GuardarContribuyenteResult {
  codigo: string;
  mensaje: string;
}

// ── Guardar representante (sp_Mrepresentante + sp_Mcontribuyente) ──

export interface GuardarRepresentanteResult {
  id: string;
}

// ── Vincular representante con contribuyente (sp_Mrepresentante @busc=13) ──

export interface VincularRepresentanteResult {
  success: boolean;
}

// ── SP result for busc=3 (Eliminar contribuyente) ──

export interface EliminarContribuyenteResult {
  success: boolean;
  mensaje: string;
}

// ── SP Rentas.sp_rentasmain @buscar=3 (Modal Representantes — Datos Contribuyente) ──

export interface ContribuyenteResumenResult {
  codigo: string;
  nombres: string;
  numDoc: string;
  direccion: string;
}

// ── SP Rentas.sp_Mrepresentante @busc=4 (Modal Representantes — grid) ──
// Mapeo posicional del legacy:
// 0 lid, 1 codigo, 4+5+6 nombres, 25 documento (tipo doc), 31 descripcion (tipo relacion), 32 direccion

export interface RepresentanteGridItem {
  cod: string;
  codigo: string;
  tipoRelacion: string;
  nombres: string;
  tipoDocumento: string;
  nroDocumento: string;
  direccion: string;
}

export interface ObtenerRepresentantesResult {
  datos: ContribuyenteResumenResult;
  representantes: RepresentanteGridItem[];
}

// ── SP Rentas.sp_rentasmain @buscar=6 (Modal Propietarios del predio — grid) ──
// Mapeo posicional del legacy PHP gridpropietariosAction:
// 0 codigo, 2 Porcen, 3 Nombre, 4 fec_venta

export interface PropietarioGridItem {
  codigo: string;
  Porcen: string;
  Nombre: string;
  fec_venta: string;
}

export interface ObtenerPropietariosResult {
  propietarios: PropietarioGridItem[];
}

// ── SP Rentas.sp_Mrepresentante @busc=6 (Editar representante — carga el form) ──
// Mapeo posicional del legacy PHP:
// 0 id, 1 codigo, 2 id_docu, 3 num_doc, 4 nombres, 5 paterno, 6 materno,
// 7 id_dist, 8 tipourb, 9 des_urb, 10 tipovia, 11 des_via, 12 id_zona,
// 13 id_urba, 14 id_via, 15 referencia, 16 manzana, 17 lote, 18 sub_lote,
// 19 numero, 20 departam, 21 nestado, 22 operador, 23 estacion,
// 27 nomzona, 28 nomurba, 30 nomvia, 31 id_tipo_relacion,
// 33 letra1, 34 numero2, 35 letra2, 36 piso, 37 numero_interno,
// 38 letra_interno, 39 tipo_interior_id, 40 tipo_edificio_id,
// 41 tipo_ingreso_id, 42 tipo_agrupamiento_id,
// 43 nombre_edificio, 44 nombre_ingreso, 45 nombre_agrupamiento

export interface EditarRepresentanteResult {
  id: string;
  codigo: string;
  idDocu: string;
  numDoc: string;
  nombres: string;
  paterno: string;
  materno: string;
  idDist: string;
  tipourb: string;
  desUrb: string;
  tipovia: string;
  desVia: string;
  idZona: string;
  idUrba: string;
  idVia: string;
  referencia: string;
  manzana: string;
  lote: string;
  subLote: string;
  numero: string;
  departam: string;
  nestado: string;
  operador: string;
  estacion: string;
  nomZona: string;
  nomUrba: string;
  nomVia: string;
  idTipoRelacion: string;
  letra1: string;
  numero2: string;
  letra2: string;
  piso: string;
  numeroInterno: string;
  letraInterno: string;
  tipoInteriorId: string;
  tipoEdificacionId: string;
  tipoIngresoId: string;
  tipoAgrupamientoId: string;
  nombreEdificio: string;
  nombreIngreso: string;
  nombreAgrupamiento: string;
}

// ── SP Rentas.sp_Mrepresentante @busc=7 (Eliminar representante) ──

export interface EliminarRepresentanteResult {
  success: boolean;
  mensaje: string;
}

// ── SP result for busc=4 (Obtener contribuyente por código — edición) ──
// Mapeo posicional igual al proyecto legacy. Columnas del SP:
// 0 codigo, 1 id_pers, 2 id_docu, 3 num_doc, 4 nombres, 5 paterno,
// 6 materno, 7 id_dist, 8 tipourb, 9 des_urb, 10 tipovia, 11 des_via,
// 12 id_zona, 13 id_urba, 14 id_via, 15 referencia, 16 manzana, 17 lote,
// 18 sub_lote, 19 numero, 20 departam, 21 nestado, 22 operador, 23 estacion,
// 24 fech_ing, 31 id_tipocontri, 32 id_subtipocontri, ...
export interface EditarContribuyenteResult {
  codigo: string;
  idPers: string;
  idDocu: string;
  numDoc: string;
  nombres: string;
  paterno: string;
  materno: string;
  idDist: string;
  tipourb: string;
  desUrb: string;
  tipovia: string;
  desVia: string;
  idZona: string;
  idUrba: string;
  idVia: string;
  referencia: string;
  manzana: string;
  lote: string;
  subLote: string;
  numero: string;
  departam: string;
  nestado: string;
  operador: string;
  estacion: string;
  fechIng: string;
  nomZona: string;
  nomUrba: string;
  nomVia: string;
  tipoContri: string;
  subTipoContri: string;
  letra1: string;
  numero2: string;
  letra2: string;
  tipoInteriorId: string;
  tipoAgrupamientoId: string;
  tipoIngresoId: string;
  tipoEdificacionId: string;
  nombreEdificio: string;
  nombreIngreso: string;
  nombreAgrupamiento: string;
  piso: string;
  letraInterno: string;
  numeroInterno: string;
  correo: string;
  partidaDefuncion: string;
  fechaDefuncion: string;
  telefono1: string;
  anexo1: string;
  telefono2: string;
  anexo2: string;
  flagNotificar: string;
}

// ── SP dbo.store_caja_framework @msquery=5|6|15|20|21 ─────────────
// Filtros del modal Estado de Cuenta, por contribuyente.

export interface EstadoCuentaPredioOption {
  /** cod_pred-anexo1 — código compuesto enviado al backend al consultar deuda */
  value: string;
  /** cod_pred-anexo1-direccion — texto mostrado en el groupbox */
  label: string;
}

export interface EstadoCuentaFiltrosResult {
  /** @msquery=5 → rango min/max, p.ej. ["01".."12"] */
  periodos: string[];
  /** @msquery=6 → rango min/max en orden descendente, p.ej. ["2026".."2008"] */
  anios: string[];
  /** @msquery=15 → predios del contribuyente */
  predios: EstadoCuentaPredioOption[];
  /** @msquery=20 → placas (cod_pred) */
  vehiculos: string[];
  /** @msquery=21 → fraccionamientos (num_docu) */
  fraccionamientos: string[];
}

// ── SP Caja.sp_EstCta_Rentas family ───────────────────────────────
// Recibos grid ("Mostrar" button) of the Estado de Cuenta modal.

/** Radio "Estado" values understood by the SPs (@estado). */
export type EstadoCuentaEstadoFiltro = '0' | '1' | '3' | '%';

export interface EstadoCuentaReciboRow {
  idrecibo: string;
  codigo: string;
  tipo: string;
  anno: string;
  codPred: string;
  anexo: string;
  subAnexo: string;
  /** "anexo-subAnexo", only for Arbitrios rows (tipo 11.00). */
  detAnexo: string;
  tipoRec: string;
  periodo: string;
  impInsol: number;
  costoEmision: number;
  impReaj: number;
  interes: number;
  desTipo: string;
  desCabecera: string;
  ubica: string;
  benefic: number;
  total: number;
  totPagado: number;
  /** Crudos del SP que la imputación de monto del ajuste de cuenta
   *  corriente necesita para armar el @dataxml legacy
   *  (sp_Compensarrecibosjson): sin transformación, str() del row. */
  estado: string;
  fecVenc: string;
  fecPago: string;
  numIngr: string;
  fechIngr: string;
  factReaj: string;
  factMora: string;
}

// ── Generar Liquidación DJ ───────────────────────────────

export interface GenerarLiquidacionDJResult {
  success: boolean;
  idliqui?: string;
  nliqui?: string;
  error?: string;
}

// ── Reporte Liquidación (pa_liquidacion @msquery=9) ───────

export interface LiquidacionReporteDetalle {
  anno: string;
  tipo_general: string;
  monto: number;
}

export interface LiquidacionReporteData {
  nombre: string;
  domicilio: string;
  codigo: string;
  nliqui: string;
  fecha: string;
  usuario: string;
  detalles: LiquidacionReporteDetalle[];
  totalNeto: number;
}

// ── Ver Pagos (Rentas.Recibos_reporte @buscar=2) ──────────

export interface VerPagosDetalle {
  anno: string;
  codObligacion: string;
  tributo: string;
  cuota: string;
  insoluto: number;
  intereses: number;
  emision: number;
  descuento: number;
  totalPagado: number;
  codReferencia: string;
}

export interface VerPagosRecibo {
  nroRecibo: string;
  fechaPago: string;
  totalPagado: number;
  contribuyente: string;
  banco: string;
  detalles: VerPagosDetalle[];
}

export interface VerPagosData {
  recibos: VerPagosRecibo[];
}

// ── Deuda Consolidada (Caja.sp_Imprime_EstCta family) ──────

export interface DeudaConsolidadoCabecera {
  codigo: string;
  nombre: string;
  direccion: string;
  fecEmision: string;
  horEmision: string;
  tipoDoc: string;
  ndoc: string;
}

export interface DeudaConsolidadoFila {
  codigo: string;
  anno: string;
  tipoagr: string;
  saldo: number;
}

export interface DeudaConsolidadoData {
  cabecera: DeudaConsolidadoCabecera;
  filas: DeudaConsolidadoFila[];
}

// ═══ Generar Deuda — conceptos (Rentas.sp_generardeuda @busc=10) ═══════════
// SP body (legacy sample):
//   exec Rentas.sp_generardeuda @busc='10', @codigo_area='4003'
// Returns two columns:
//   tipo      → value del option (e.g. "10.86")
//   concepto  → label del option (e.g. "ACOG. AMNISTIA. PIT")

export interface GenerarDeudaConcepto {
  tipo: string;
  concepto: string;
}

// ═══ Períodos / Declaración Jurada (Rentas.sp_rentasmain @buscar=1,2,4) ═══

/** @buscar=1 — Lista de períodos (años) del contribuyente */
export interface PeriodoAnno {
  anno: string;
}

/** @buscar=2 — Resumen de un período específico */
export interface PeriodoDetalle {
  codigo: string;
  anno: string;
  nroPredi: string;
  totAutoavaluo: string;
  baseImponible: string;
  impAnual: string;
  impTrime: string;
  costoEmi: string;
  porInafec: string;
}

/** @buscar=4 — Predios de un contribuyente en un período */
export interface PredioDJItem {
  tipo: string;
  codPred: string;
  anexo: string;
  direccion: string;
  areaTerreno: string;
  porcenPropiedad: string;
  totalAutoavaluo: string;
  arancel: string;
  predioVendido: string;
  uso: string;
}

/** @buscar=9 — Historial de Declaraciones Juradas por predio (legacy historicopredio) */
export interface HistorialPredioItem {
  codigo: string;
  cod_pred: string;
  anexo: string;
  sub_anexo: string;
  dj_predial: string;
  anno: string;
  motivo_declaracion: string;
  condicion_propiedad: string;
  tipo_adquisicion: string;
  fecha: string;
  porc_propiedad: string;
  area_terreno: string;
  registrado: string;
  fiscalizado: string;
}

export interface HistorialPredioHeader {
  codigo: string;
  nombre: string;
  documento: string;
  direccion: string;
}

export interface HistorialPredioResult {
  header: HistorialPredioHeader;
  rows: HistorialPredioItem[];
}

// ═══ Hoja de Resumen predial (Rentas.sp_MHRpred) ═══

export interface HojaResumenComboOption { value: string; label: string }

export interface HojaResumenCombosResult {
  regimen: HojaResumenComboOption[];
  motivos: HojaResumenComboOption[];
}

export interface HojaResumenEditarResult {
  codigo: string;
  anno: string;
  numResol: string;
  fecResol: string;
  nroExpediente: string;
  baseLegal: string;
  regimen: string;
  motivo: string;
  vigDesde: string;
  vigHasta: string;
  observacion: string;
  bloquearEmi: string;
  usuarioReg: string;
  fechaReg: string;
  estacionReg: string;
  /** N° y fecha de la DJ (grupo Declaración Jurada). */
  numDecla: string;
  fecDecla: string;
  /** Fechas de vigencia del registro (txtdesde/txthasta del legado). */
  fecVigDesde: string;
  fecVigHasta: string;
  /** Totales de la DJ asociada, para el bloque readonly del modal. */
  nroPredios: string;
  totalAutovaluo: string;
  baseImponible: string;
  impAnual: string;
  impTrimestral: string;
  costoEmision: string;
}

export interface GuardarHojaResumenResult {
  success: boolean;
  mensaje: string;
}

// ═══ Determinación (Impuesto Predial / Arbitrios) ═══

export interface DeterminacionResult {
  success: boolean;
  mensaje: string;
}

// ═══ Predio — Primera Inscripción / mantenimiento (Rentas/gpredios) ═══

export interface GuardarPredioResult {
  success: boolean;
  mensaje: string;
  codigo: string;
  codPred: string;
  anexo: string;
  subAnexo: string;
}

export interface PredioComboOption {
  value: string;
  label: string;
}

/** Combos del formulario de predio (1ra. Inscripción / mantenimiento).
 *  Reúne todos los selects que el legado pinta en prediosAction. */
export interface PredioCombosResult {
  cmbUso: PredioComboOption[];
  cmbTipPredio: PredioComboOption[];
  cmbEstadoConst: PredioComboOption[];
  cmbCondicion: PredioComboOption[];
  cmbCondicionpredio: PredioComboOption[];
  cmbInterior: PredioComboOption[];
  cmbSituacionPredio: PredioComboOption[];
  cmbTipoEdificio: PredioComboOption[];
  cmbTipoIngreso: PredioComboOption[];
  cmbTipoAgrupamiento: PredioComboOption[];
  cmbTipoAdqui: PredioComboOption[];
  cmbMotivoReg: PredioComboOption[];
  cmbMotivoDec: PredioComboOption[];
  cb_notaria: PredioComboOption[];
  cb_motivodescargo: PredioComboOption[];
  /** Usos de arbitrios por año: limpieza 11.01, barrido 11.02, parque 11.03, serenazgo 11.04. */
  cb_limpieza: PredioComboOption[];
  cb_barrido: PredioComboOption[];
  cb_parque: PredioComboOption[];
  cb_serenazgo: PredioComboOption[];
  /** Combos de la grilla de Construcciones (Rentas.caracteristicas_piso). */
  cb_tiponivel: PredioComboOption[];
  cb_material: PredioComboOption[];
  cb_estado: PredioComboOption[];
  cb_clasifica: PredioComboOption[];
  cb_unidad_medida: PredioComboOption[];
  /** Combo "detalle instalación" de la grilla de Instalaciones (sp_MInstalacion @busc=5). */
  detalle_inst: PredioComboOption[];
  /** Valor viene como "codigo|unid-medida" para autocompletar med., como el legado. */
}

/**
 * Datos completos de un predio para edición (Mantenimiento de Predios).
 * Mapea el resultado de Rentas.sp_VistaPred @msquery=1 (legacy prediosAction).
 * Los índices coinciden con el array posicional del SP legacy.
 */
export interface PredioDataResult {
  // Identificadores
  codigo: string;
  anno: string;
  codPred: string;
  anexo: string;
  subAnexo: string;
  // Ubicación
  cbtipopredio: string;
  txtCvia: string;
  txtVia: string;
  txtCp: string;
  txtSector: string;
  txtArancel: string;
  txtDir: string;
  txtNro: string;
  txtDpto: string;
  txtMza: string;
  txtLte: string;
  txtSubLte: string;
  txtFrontis: string;
  txtNro2: string;
  txtLetra: string;
  txtLetra2: string;
  txtFondo: string;
  // Características
  cmbUso: string;
  cmbTipPredio: string;
  cmbEstadoConst: string;
  cmbCondicion: string;
  cmbCondicionpredio: string;
  cmbInterior: string;
  cmbTipoAdqui: string;
  cmbMotivoReg: string;
  cmbMotivoDec: string;
  cmbSituacionPredio: string;
  txtNroCond: string;
  txtNroPiso: string;
  txtAreaTerreno: string;
  txtAreaComun: string;
  txtPorcenPropiedad: string;
  txtPorcenConstruccion: string;
  txtAreaUso: string;
  txtFecAdqui: string;
  txtFecTrans: string;
  txtLuz: string;
  txtAgua: string;
  txtObs: string;
  txtObservacionPredio: string;
  chAfectoPred: string;
  chbVendido: string;
  chbLicencia: string;
  chbConformidad: string;
  chbDeclaracionFab: string;
  // Condición especial
  txtDocEspecial: string;
  txtNroDocEspecial: string;
  txtFechDocEspecial: string;
  txtFechDocEspecialInicial: string;
  txtFechDocEspecialFinal: string;
  // Situación / Fiscalización
  txtSituacionDocumento: string;
  txtSituacionNroDoc: string;
  txtSituacionFechDoc: string;
  txtFechaFisca: string;
  txtNroFisca: string;
  // Edificio / Ingreso / Agrupamiento
  cmbTipoEdificio: string;
  txtNomEdificio: string;
  txtPiso: string;
  txtNumeroInterno: string;
  txtLetraInterno: string;
  cmbTipoIngreso: string;
  txtNomIngreso: string;
  cmbTipoAgrupamiento: string;
  txtNomAgrupamiento: string;
  // Arbitrios
  txtArbAfecto: string;
  cbAfectMesDesde: string;
  cbAfectMesHasta: string;
  txtArbObs: string;
  txtUbiPar: string;
  cb_limpieza: string;
  cb_barrido: string;
  cb_parque: string;
  cb_serenazgo: string;
  // Resumen del predio (bloque superior, solo lectura)
  txtTerreno: string;
  txtConstruccion: string;
  txtInstalaciones: string;
  txtAutovaluo: string;
  txtBarrido: string;
  txtRecoleccion: string;
  txtParques: string;
  txtSerenazgo: string;
  // Auditoría
  usuario: string;
  estacion: string;
  fechmod: string;
}

// ── Baja de Predio (descargo) — [Rentas].[BajasPredio] ──
export interface BajaPredioResult {
  success: boolean;
  mensaje: string;
}

// ── Buscador de Adquirientes (Baja de Predio) — Rentas.sp_Mcontribuyentebaja ──
// Legacy: frmbusbajapre popup + consultaAction (gridBajapred).
// Positional mapping from muestraDatosBajaPred / grid columns:
//   0 codigo, 3 documento, 4+5+6 nombres, 15 direccion,
//   25 tipodoc, 26 tipopersona, 27 subpersona.
export interface AdquirienteGridItem {
  codigo: string;
  nombres: string;
  documento: string;
  direccion: string;
  tipodoc: string;
  tipopersona: string;
  subpersona: string;
}

// ── Post-save grid reload (Primera Inscripción modal) ──
// Legacy: gridpisosAction / gridinstalAction / griddocAction Zend controllers.
// Positional mapping over the SP recordsets (Object.values order); fields
// match the modal's local PisoRow / InstalRow / DocRow interfaces exactly.

/**
 * Piso valuation — legacy Rentas/valorpisoAction → rentas.calculo_piso @msquery=1.
 * Positional map (legacy echo): col[0]=valorUnit, col[1]=incremento,
 * col[2]=depreciacion, col[3]=valorUnitDeprec, col[4]=valorAreaConst.
 */
export interface ValorPisoResult {
  valorUnit: string;
  incremento: string;
  depreciacion: string;
  valorUnitDeprec: string;
  valorAreaConst: string;
}

/** [Rentas].[sp_VistaPred] @msquery=2 — one row per Construcción (piso). */
export interface PredioPisoGridItem {
  idpisos: string;
  cidindi: string;
  nropiso: string;
  mescons: string;
  aniocons: string;
  iddepcl: string;
  iddepma: string;
  iddepco: string;
  esmuros: string;
  estecho: string;
  acapiso: string;
  acapuer: string;
  acareve: string;
  acabanio: string;
  instele: string;
  arconde: string;
  uconant: string;
  umedida: string;
  referencia: string;
}

/** [Rentas].[sp_MInstalacion] @busc=4 — one row per Instalación. */
export interface PredioInstalGridItem {
  idinsta: string;
  cidindi: string;
  cidinst: string;
  cidnomb: string;
  mescons: string;
  aniocons: string;
  iddepcl: string;
  iddepma: string;
  iddepco: string;
  dmlargo: string;
  dmancho: string;
  dmaltos: string;
  protota: string;
  vunimed: string;
  vdescri: string;
  referenciainst: string;
}

/** [Rentas].[sp_Docu] @msquery=4 — one row per Documento. */
export interface PredioDocGridItem {
  iddoc: string;
  idreg: string;
  docnombre: string;
  docdetalle: string;
}

export interface BuscarAdquirientesParams {
  tipo_busqueda: string;
  codigo: string;
  nombres: string;
  paterno: string;
  materno: string;
  razon: string;
  num_doc: string;
  page: number;
  limit: number;
}

/**
 * Legacy Rentas.sp_Verbaja @busc=5 — frmbajapredio "Ver Baja Predio" grid.
 * One row per baja registered for the contribuyente. All fields are strings
 * (positional map from the SP's SELECT; legacy used utf8_encode = no-op).
 */
export interface VerBajaPredioItem {
  codigo: string;
  anno: string;
  cod_pred: string;
  anexo: string;
  sub_anexo: string;
  direccion: string;
  fechdescargo: string;
  fech_declaracion: string;
  dj_predial: string;
  codhistorial: string;
}

/**
 * Legacy rptdescargo Jasper report — [Rentas].[BajasPredio] @buscar=2.
 * One row with every field needed to print the "Descargo de Baja de Predio".
 * All fields are strings (trimmed; null-safe -> '').
 */
export interface ReporteDescargoData {
  codigo: string;
  anno: string;
  cod_pred: string;
  tipo_pred: string;
  anexo: string;
  sub_anexo: string;
  descargo: string;
  porc_propiedad: string;
  observacion: string;
  fecha_transferencia: string;
  notaria: string;
  codigo_adquiriente: string;
  direccion_predio: string;
  fech_declaracion: string;
  nombre: string;
  tipo_detalle: string;
  subtipo_detalle: string;
  documento: string;
  num_doc: string;
  adquiriente: string;
  num_doc_adquiriente: string;
  documento_adquiriente: string;
  tipo_detalle_adquiriente: string;
  subtipo_detalle_adquiriente: string;
  nro_declaracion: string;
  fecha_registro: string;
  operador: string;
  estacion: string;
  fecha_impresion: string;
}

// ── Historial Baja Predio (legacy rentas/historicobajapredio) — cabecera ──
// Header of the "Historial Baja de Predios" popup. nombre comes from
// Rentas.sp_rentasmain @buscar=3 (positional row[1]) and direccion from
// @buscar=9 (positional row[0]); the rest echoes the ver-baja row keys.
export interface HistorialBajaCabecera {
  codigo: string;
  nombre: string;
  cod_pred: string;
  anexo: string;
  sub_anexo: string;
  direccion: string;
  anno: string;
  codhistorial: string;
}

// ── Historial Baja Predio — grids (legacy rentas/historicobajapredio) ──
// All fields are strings (positional mapping, trimmed; null-safe -> '').
// PU uses the legacy controller key `porc_propiedad` (row[15]). The phase-1
// scaffold named it `porcen_propiedad`, which the legacy grid silently
// displayed blank because the SQL payload never carries that name; this
// drift fix is intentional.
export interface HistorialPuGridItem {
  anno: string;
  uso: string;
  condi: string;
  estado: string;
  tipo: string;
  num_pisos: string;
  frontis: string;
  total_area_constru: string;
  area_terreno: string;
  area_comun: string;
  arancel: string;
  val_total_terreno: string;
  val_total_constru: string;
  val_total_instala: string;
  val_autoavaluo: string;
  porc_propiedad: string;
  total_autoavaluo: string;
  fecha_de_baja: string;
  cod_baja: string;
}

export interface HistorialPisoGridItem {
  anno: string;
  niv_piso: string;
  ano_cons: string;
  anno_antig: string;
  depcla: string;
  depmat: string;
  depcon: string;
  cate_muros: string;
  cate_techos: string;
  cate_pisos: string;
  cate_puert: string;
  cate_reves: string;
  cate_banno: string;
  cate_insel: string;
  val_unitar: string;
  incremento: string;
  por_deprec: string;
  val_deprec: string;
  val_un_dep: string;
  area_const: string;
  valo_const: string;
  const_afec: string;
  porc_propiedad: string;
  fecha_de_baja: string;
  cod_baja: string;
}

export interface HistorialInstalacionGridItem {
  anno: string;
  item_instalacion: string;
  descri_gener: string;
  ano_cons: string;
  anno_antig: string;
  depcla: string;
  depmat: string;
  depcon: string;
  alto: string;
  largo: string;
  ancho: string;
  val_estima: string;
  val_unitar: string;
  por_deprec: string;
  val_deprec: string;
  val_un_dep: string;
  cantidad: string;
  val_instalac: string;
  insta_afect: string;
  fecha_de_baja: string;
  cod_baja: string;
}
