import { DeclaracionJuradaService } from './declaracion-jurada.service';
import { DatabaseService } from '../../database/database.service';
import { GenerarDeudaGuardarDto } from './dto/generar-deuda-guardar.dto';
import { PredioDataResult } from './dto/declaracion-jurada.types';

// ── Generar Deuda — Guardar (Rentas.sp_generardeuda @busc=12) ─────────────
//
// Regression guard for the date format sent to the SP.
//
// The SQL Server connection used by this backend runs with
// LANGUAGE = us_english, and under that language `dd/MM/yyyy` raises
// error 242 ("The conversion of a varchar data type to a datetime data
// type resulted in an out-of-range value") because the SP inserts
// @fecha_multa straight into the `fec_venc` datetime column of
// caja.mrecibos. `YYYYMMDD` is the only format that parses under both
// us_english and Español, so it is the one the service must send.

describe('DeclaracionJuradaService — guardarGenerarDeuda', () => {
  let db: jest.Mocked<Pick<DatabaseService, 'executeProcedure'>>;
  let service: DeclaracionJuradaService;

  const baseDto: GenerarDeudaGuardarDto = {
    codigo: '0279126',
    anio_desde: '2026',
    anio_hasta: '2026',
    codigo_infraccion: '10.86',
    monto_multa: 120.5,
    fecha_multa: '2026-10-16',
    operador: 'mvaez',
    estacion: 'INFOSAT01',
    glosa: 'observacion',
  };

  /** fecha_multa tal como se envía al SP en la primera llamada. */
  const fechaEnviadaAlSp = (): unknown => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params = db.executeProcedure.mock.calls[0][1] as any;
    return params.fecha_multa;
  };

  beforeEach(() => {
    db = {
      executeProcedure: jest
        .fn()
        .mockResolvedValue({ recordset: [], recordsets: [] }),
    };
    service = new DeclaracionJuradaService(db as unknown as DatabaseService);
  });

  it('normaliza una fecha ISO a YYYYMMDD', async () => {
    await service.guardarGenerarDeuda(baseDto);

    expect(fechaEnviadaAlSp()).toBe('20261016');
  });

  it('normaliza una fecha dd/MM/yyyy a YYYYMMDD', async () => {
    await service.guardarGenerarDeuda({
      ...baseDto,
      fecha_multa: '16/10/2026',
    });

    expect(fechaEnviadaAlSp()).toBe('20261016');
  });

  it('nunca envía el separador "/" (que rompe la conversión a datetime)', async () => {
    await service.guardarGenerarDeuda(baseDto);

    expect(String(fechaEnviadaAlSp())).not.toContain('/');
  });

  it('sigue enviando el resto de parámetros del SP sin cambios', async () => {
    await service.guardarGenerarDeuda(baseDto);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [procedure, params] = db.executeProcedure.mock.calls[0] as any;
    expect(procedure).toBe('Rentas.sp_generardeuda');
    expect(params).toMatchObject({
      busc: 12,
      codigo: '0279126',
      desde: '2026',
      hasta: '2026',
      codigo_infraccion: '10.86',
      monto_multa: 120.5,
      operador: 'mvaez',
      estacion: 'INFOSAT01',
      glosa: 'observacion',
    });
  });

  // ── estado derivado de los mensajes de estado del SP ────────────────────
  //
  // El SP `Rentas.sp_generardeuda @busc=12` NO devuelve el id del recibo:
  // emite recordsets de una sola columna sin nombre (`{'': 'mensaje'}`) cuyo
  // valor es un mensaje de estado. El servicio debe traducirlos a `estado`.

  /** Fija los recordsets que devolverá executeProcedure en el test actual. */
  const conRecordsets = (recordsets: unknown[][]): void => {
    db.executeProcedure.mockResolvedValue({
      recordset: [],
      recordsets,
    } as never);
  };

  it("estado 'ok' cuando el SP responde 'Actualizado correctamente.. '", async () => {
    conRecordsets([[{ '': 'Actualizado correctamente.. ' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result).toEqual({ idMulta: null, estado: 'ok' });
  });

  it("estado 'error' cuando el SP responde 'fallla'", async () => {
    conRecordsets([[{ '': 'fallla' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result.estado).toBe('error');
    expect(result.idMulta).toBeNull();
  });

  it("estado 'error' cuando el SP responde 'Falta Codigo Infraccion'", async () => {
    conRecordsets([[{ '': 'Falta Codigo Infraccion' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result.estado).toBe('error');
    expect(result.idMulta).toBeNull();
  });

  it("estado 'sin_cambios' cuando el SP responde 'NIMI'", async () => {
    conRecordsets([[{ '': 'NIMI' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result).toEqual({ idMulta: null, estado: 'sin_cambios' });
  });

  it("estado 'error' (fail-closed) cuando no hay ningún mensaje reconocible", async () => {
    conRecordsets([[]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result).toEqual({ idMulta: null, estado: 'error' });
  });

  it("estado 'error' (fail-closed) cuando el SP no emite recordsets", async () => {
    db.executeProcedure.mockResolvedValue({
      recordset: [],
      recordsets: [],
    } as never);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result).toEqual({ idMulta: null, estado: 'error' });
  });

  it("puebla idMulta y estado 'ok' cuando el SP devuelve un id numérico", async () => {
    conRecordsets([[], [{ '': '991' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result).toEqual({ idMulta: '991', estado: 'ok' });
  });

  it("un error posterior gana sobre un id numérico (prioridad error > ok)", async () => {
    conRecordsets([[{ '': '991' }], [{ '': 'fallla' }]]);

    const result = await service.guardarGenerarDeuda(baseDto);

    expect(result.estado).toBe('error');
  });
});

// ── getPredioData (Mantenimiento de Predio) ──────────────────────────

describe('DeclaracionJuradaService — getPredioData', () => {
  let db: jest.Mocked<Pick<DatabaseService, 'executeProcedure'>>;
  let service: DeclaracionJuradaService;

  beforeEach(() => {
    db = {
      executeProcedure: jest.fn().mockResolvedValue({ recordset: [], recordsets: [] } as any),
    };
    service = new DeclaracionJuradaService(db as unknown as DatabaseService);
  });

  it('lanza error si el predio no existe', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [], recordsets: [] } as any);

    await expect(
      service.getPredioData('0279126', '2026', '000172956', '0001', '0001'),
    ).rejects.toThrow('Predio no encontrado.');
  });

  it('ejecuta Rentas.sp_VistaPred con msquery=1 y las claves del predio', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [{ codigo: '0279126' }], recordsets: [] } as any);

    await service.getPredioData('0279126', '2026', '000172956', '0001', '0001');

    const [procedure, params] = db.executeProcedure.mock.calls[0] as unknown[];
    expect(procedure).toBe('[Rentas].[sp_VistaPred]');
    expect(params).toMatchObject({
      msquery: 1,
      codigo: '0279126',
      anno: '2026',
      cod_pred: '000172956',
      anexo: '0001',
      sub_anexo: '0001',
    });
  });

  // Fila real devuelta por Rentas.sp_VistaPred @msquery=1 (columnas clave
  // verificadas contra la BD). El mapeo es POR NOMBRE: el SP trae columnas
  // sin nombre que colapsan en la clave '' del objeto y rompen cualquier
  // lectura posicional.
  const filaReal = (): Record<string, unknown> => ({
    codigo: '0279126',
    anno: '2026',
    cod_pred: '000172956',
    tipo_pred: '1',
    anexo: '0001',
    sub_anexo: '0001',
    id_via: '0010204500-01',
    num_manz: 'B',
    num_lote: '13',
    num_call: 'S/N',
    num_depa: '',
    referenc: 'LA RINCONADA DE HUACACHINA',
    id_condi: '04',
    id_uso: '004',
    id_estado: '02',
    id_tipo: '01',
    suministro_luz: '',
    suministro_agua: '',
    lice_cons: false,
    conf_obra: false,
    decl_fabr: false,
    num_pisos: '2',
    num_condo: '1',
    // datetime -> Date en node-mssql
    fec_compra: new Date(1900, 0, 1),
    fec_venta: new Date(2009, 11, 5),
    venta_pre: true,
    ubi_par: '',
    frontis: '0.00',
    area_terreno: '210.00',
    area_comun: '120.40',
    arancel: '0.00',
    val_total_terreno: '183.00',
    val_total_constru: '22033.20',
    val_total_instala: '154489.20',
    val_autoavaluo: '10012.89',
    porcen_propiedad: '186535.29',
    total_autoavaluo: '100.00',
    afec_pred: true,
    afec_arbitrios: true,
    arbitrios_desde: '01',
    arbitrios_hasta: '12',
    afec_serenazgo: false,
    serenazgo_desde: '01',
    serenazgo_hasta: '12',
    observacion: '',
    nestado: '1',
    operador: 'mvaez',
    estacion: 'INFOSAT01',
    f_ultima_modifi: new Date(2026, 0, 16, 7, 16, 58),
    // columnas sin nombre: node-mssql las deja en la clave ''
    '': '05/12/2009',
    nombre_cp: 'URB. LA RINCONADA DE HUACACHINA II ETAPA',
    nombre_via: 'MZ LA RINCONADA DE HUACACHINA II ETAPA',
    arb_observacion: '',
    id_tipoadqui: '',
    id_tipo_motivo: '',
    area_ocupada: '0.00',
    numero2: '',
    letra: '',
    letra2: '',
    tipo_interior_id: '',
    nom_zona: 'ZONA04',
    fondo: '0.00',
    motivo_declaracion_id: '',
    cond_espe_predio_id: '',
    situacion_predio_id: '',
    cond_espe_documento: '',
    cond_espe_nrodocumento: '',
    cond_espe_fecha: new Date(1900, 0, 1),
    cond_espe_fecha_inicio: new Date(1900, 0, 1),
    cond_espe_fecha_fin: new Date(1900, 0, 1),
    situacion_documento: '',
    situacion_nrodocumento: '',
    situacion_fecha: new Date(1900, 0, 1),
    tipo_edificio_id: '',
    nombre_edificio: '',
    piso: '',
    numero_interno: '',
    letra_interno: '',
    tipo_ingreso_id: '',
    nombre_ingreso: '',
    tipo_agrupamiento_id: '',
    nombre_agrupamiento: '',
    porcen_construccion: '100.00',
    observacionpredio: 'OBSERVACION DE PRUEBA',
  });

  it('mapea las columnas por NOMBRE (no por posición)', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [filaReal()], recordsets: [] } as any);

    const r = await service.getPredioData('0279126', '2026', '000172956', '0001', '0001');

    // Identificadores
    expect(r.codigo).toBe('0279126');
    expect(r.anno).toBe('2026');
    expect(r.codPred).toBe('000172956');
    expect(r.anexo).toBe('0001');
    expect(r.subAnexo).toBe('0001');

    // Ubicación
    expect(r.cbtipopredio).toBe('1');
    expect(r.txtCvia).toBe('0010204500-01');
    expect(r.txtVia).toBe('MZ LA RINCONADA DE HUACACHINA II ETAPA');
    expect(r.txtCp).toBe('URB. LA RINCONADA DE HUACACHINA II ETAPA');
    expect(r.txtSector).toBe('ZONA04');
    expect(r.txtDir).toBe('LA RINCONADA DE HUACACHINA');
    expect(r.txtNro).toBe('S/N');
    expect(r.txtMza).toBe('B');
    expect(r.txtLte).toBe('13');
    expect(r.txtFrontis).toBe('0.00');

    // Características
    expect(r.cmbUso).toBe('004');
    expect(r.cmbTipPredio).toBe('01');
    expect(r.cmbEstadoConst).toBe('02');
    expect(r.cmbCondicion).toBe('04');
    expect(r.txtNroCond).toBe('1');
    expect(r.txtNroPiso).toBe('2');
    expect(r.txtAreaTerreno).toBe('210.00');
    expect(r.txtAreaComun).toBe('120.40');
    expect(r.txtPorcenPropiedad).toBe('186535.29');
    expect(r.txtPorcenConstruccion).toBe('100.00');
    expect(r.txtAreaUso).toBe('0.00');

    // Resumen del predio
    expect(r.txtTerreno).toBe('183.00');
    expect(r.txtConstruccion).toBe('22033.20');
    expect(r.txtInstalaciones).toBe('154489.20');
    expect(r.txtAutovaluo).toBe('10012.89');

    // Arbitrios
    expect(r.txtArbAfecto).toBe('1');
    expect(r.cbAfectMesDesde).toBe('01');
    expect(r.cbAfectMesHasta).toBe('12');

    // Auditoría
    expect(r.usuario).toBe('mvaez');
    expect(r.estacion).toBe('INFOSAT01');
    expect(r.fechmod).toBe('2026-01-16 07:16:58');
  });

  it('normaliza los bit de SQL Server a "1" / "0"', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [filaReal()], recordsets: [] } as any);

    const r = await service.getPredioData('0279126', '2026', '000172956', '0001', '0001');

    expect(r.chAfectoPred).toBe('1');   // afec_pred = true
    expect(r.chbVendido).toBe('1');     // venta_pre = true
    expect(r.chbLicencia).toBe('0');    // lice_cons = false
    expect(r.chbConformidad).toBe('0'); // conf_obra = false
    expect(r.chbDeclaracionFab).toBe('0'); // decl_fabr = false
  });

  it('convierte los datetime a YYYY-MM-DD y vacía el centinela 01/01/1900', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [filaReal()], recordsets: [] } as any);

    const r = await service.getPredioData('0279126', '2026', '000172956', '0001', '0001');

    expect(r.txtFecAdqui).toBe('');          // 01/01/1900 -> sin fecha
    expect(r.txtFecTrans).toBe('2009-12-05'); // valor real
    expect(r.txtFechDocEspecial).toBe('');
    expect(r.txtFechDocEspecialInicial).toBe('');
    expect(r.txtFechDocEspecialFinal).toBe('');
    expect(r.txtSituacionFechDoc).toBe('');
  });

  it('no rompe con filas donde faltan columnas', async () => {
    db.executeProcedure.mockResolvedValue({ recordset: [{ codigo: '0279126' }], recordsets: [] } as any);

    const r = await service.getPredioData('0279126', '2026', '000172956', '0001', '0001');

    expect(r.codigo).toBe('0279126');
    expect(r.txtAreaTerreno).toBe('');
    expect(r.chAfectoPred).toBe('0');
    expect(r.txtFecAdqui).toBe('');
  });
});

// ── Propietarios del predio (Rentas.sp_rentasmain @buscar=6, @cod_pred) ──
// Mapeo posicional del legacy: 0 codigo, 2 Porcen, 3 Nombre, 4 fec_venta

describe("DeclaracionJuradaService — obtenerPropietarios", () => {
  let db: jest.Mocked<Pick<DatabaseService, 'executeProcedure'>>;
  let service: DeclaracionJuradaService;

  beforeEach(() => {
    db = {
      executeProcedure: jest
        .fn()
        .mockResolvedValue({ recordset: [], recordsets: [] }),
    };
    service = new DeclaracionJuradaService(db as unknown as DatabaseService);
  });

  const conRecordset = (rows: unknown[][]): void => {
    db.executeProcedure.mockResolvedValue({
      recordset: rows,
      recordsets: [],
    } as never);
  };

  it("ejecuta Rentas.sp_rentasmain con buscar=6 y cod_pred", async () => {
    conRecordset([[]]);

    await service.obtenerPropietarios("000172956");

    const [procedure, params] = db.executeProcedure.mock.calls[0] as unknown[];
    expect(procedure).toBe("Rentas.sp_rentasmain");
    expect(params).toMatchObject({ buscar: 6, cod_pred: "000172956" });
  });

  it("mapea las filas del recordset a PropietarioGridItem", async () => {
    conRecordset([
      ["000172956", "x", "50", "PEREZ JUAN", "15/03/2024"],
      ["000172956", "x", "50", "GOMEZ MARIA", "01/01/2023"],
    ]);

    const result = await service.obtenerPropietarios("000172956");

    expect(result.propietarios).toEqual([
      {
        codigo: "000172956",
        Porcen: "50",
        Nombre: "PEREZ JUAN",
        fec_venta: "15/03/2024",
      },
      {
        codigo: "000172956",
        Porcen: "50",
        Nombre: "GOMEZ MARIA",
        fec_venta: "01/01/2023",
      },
    ]);
  });

  it("devuelve array vacio cuando el recordset esta vacio", async () => {
    conRecordset([]);

    const result = await service.obtenerPropietarios("000172956");

    expect(result.propietarios).toEqual([]);
  });

  it("trima espacios de los valores devueltos por el SP", async () => {
    conRecordset([[" 000172956 ", "x", " 50 ", " PEREZ JUAN ", " 15/03/2024 "]]);

    const result = await service.obtenerPropietarios("000172956");

    expect(result.propietarios[0]).toEqual({
      codigo: "000172956",
      Porcen: "50",
      Nombre: "PEREZ JUAN",
      fec_venta: "15/03/2024",
    });
  });

  it("lanza error cuando cod_pred esta vacio", async () => {
    await expect(service.obtenerPropietarios("")).rejects.toThrow(
      "Código de predio no válido.",
    );
    expect(db.executeProcedure).not.toHaveBeenCalled();
  });
});
