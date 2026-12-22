import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from '../../database/database.service';
import { DeclaracionJuradaService } from './declaracion-jurada.service';

/**
 * Eliminar Acogimiento — port of the legacy Rentascaja/eliminaracogAction.
 * Spec: odd/tasks/eliminar-acogimiento.md (S4-S6, S8).
 */
describe('DeclaracionJuradaService.eliminarAcogimiento', () => {
  let service: DeclaracionJuradaService;
  let queryWithParams: jest.Mock;

  beforeEach(async () => {
    queryWithParams = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeclaracionJuradaService,
        {
          provide: DatabaseService,
          useValue: {
            queryWithParams,
            query: jest.fn(),
            executeProcedure: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<DeclaracionJuradaService>(DeclaracionJuradaService);
  });

  const params = {
    idrecibo: 20001,
    operador: 'USUARIO',
    estacion: '10.0.0.5',
  };

  it("sin permiso 01.01.43 responde 'No tienes Permiso para Eliminar Acogimientos (01.01.43).' y no actualiza datos", async () => {
    queryWithParams.mockResolvedValueOnce({ recordset: [{ permiso: 0 }] });

    const result = await service.eliminarAcogimiento(params);

    expect(result).toEqual({
      success: false,
      error: 'No tienes Permiso para Eliminar Acogimientos (01.01.43).',
    });
    // Only the permission check ran — no UPDATE was issued.
    expect(queryWithParams).toHaveBeenCalledTimes(1);
    const [sql, queryParams] = queryWithParams.mock.calls[0];
    expect(sql).toMatch(/fn_ver_acceso/i);
    expect(sql).toContain('01.01.43');
    expect(queryParams).toEqual({ usuario: 'USUARIO' });
  });

  it("con permiso soft-deletea el acogimiento (estado '2') y devuelve el mensaje legacy", async () => {
    queryWithParams
      .mockResolvedValueOnce({ recordset: [{ permiso: 1 }] })
      .mockResolvedValueOnce({
        recordset: [
          {
            resultado: '1',
            mensaje: 'Se Eliminó correctamente el(los) Acogimiento(s).',
          },
        ],
      });

    const result = await service.eliminarAcogimiento(params);

    expect(result).toEqual({
      success: true,
      message: 'Se Eliminó correctamente el(los) Acogimiento(s).',
    });
    expect(queryWithParams).toHaveBeenCalledTimes(2);
    const [sql, queryParams] = queryWithParams.mock.calls[1];
    // Both legacy UPDATEs, scoped to the idrecibo and to acogimiento tipo_rec codes.
    expect(sql).toMatch(/UPDATE\s+Caja\.MRecibos\s+SET\s+estado\s*=\s*'2'/i);
    expect(sql).toMatch(/operador\s*=\s*@usuario/i);
    expect(sql).toMatch(/estacion\s*=\s*@estacion/i);
    expect(sql).toMatch(/fec_pago\s*=\s*GETDATE\(\)/i);
    expect(sql).toMatch(/UPDATE\s+Certificado\.Cabecera\s+SET\s+estado\s*=\s*'2'/i);
    expect(sql).toMatch(/usu_act\s*=\s*@usuario/i);
    expect(sql).toMatch(/estacion_act\s*=\s*@estacion/i);
    expect(sql).toMatch(/fec_act\s*=\s*GETDATE\(\)/i);
    for (const code of ['00.46', '00.47', '00.48', '00.49', '00.50', '46.35', '00.97', '25.19']) {
      expect(sql).toContain(`'${code}'`);
    }
    expect(queryParams).toEqual({
      idrecibo: 20001,
      usuario: 'USUARIO',
      estacion: '10.0.0.5',
    });
  });

  it("si el recibo no es acogimiento responde 'Seleccione solo Acogimientos!'", async () => {
    queryWithParams
      .mockResolvedValueOnce({ recordset: [{ permiso: 1 }] })
      .mockResolvedValueOnce({
        recordset: [{ resultado: '0', mensaje: 'Seleccione solo Acogimientos!' }],
      });

    const result = await service.eliminarAcogimiento(params);

    expect(result).toEqual({ success: false, error: 'Seleccione solo Acogimientos!' });
  });

  it("un error inesperado responde 'Error al intentar eliminar Acogimiento: <detalle>'", async () => {
    queryWithParams.mockRejectedValueOnce(new Error('timeout SQL'));

    const result = await service.eliminarAcogimiento(params);

    expect(result).toEqual({
      success: false,
      error: 'Error al intentar eliminar Acogimiento: timeout SQL',
    });
  });
});

/**
 * Ver Detalle VT — SP_Dvalores msquery 7/1/2.
 * Spec: odd/tasks/ver-detalle-vt.md (S3-S6).
 */
describe('DeclaracionJuradaService.getDetalleVT', () => {
  let service: DeclaracionJuradaService;
  let executeProcedure: jest.Mock;

  const headerRow = {
    c0: '08',
    c1: '123',
    c2: '2024',
    c3: 'PREDIAL',
    c4: '45',
    c5: '2026',
    c6: '2024-05-10',
    c7: '000123',
    c8: 'JUAN PEREZ',
  };
  const parentRow = {
    no_name_1: 1,
    id: 0,
    anno: '2024',
    imp_insol: 100,
    imp_reaj: 10,
    costo_emis: 5,
    mora: 2,
    total: 117,
    anio: 'G1',
  };
  const childRow = {
    no_name_1: 2,
    id: 1,
    anno: '01',
    imp_insol: 60,
    imp_reaj: 6,
    costo_emis: 3,
    mora: 1,
    total: 70,
    anio: 'G1',
  };

  beforeEach(async () => {
    executeProcedure = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeclaracionJuradaService,
        {
          provide: DatabaseService,
          useValue: {
            executeProcedure,
            query: jest.fn(),
            queryWithParams: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get<DeclaracionJuradaService>(DeclaracionJuradaService);
  });

  it('consulta msquery 7/1/2 y arma documento, cabecera, filas e importe total', async () => {
    executeProcedure.mockImplementation(
      async (_sp: string, params: Record<string, any>) => {
        if (Number(params.msquery) === 7) return { recordset: [headerRow] };
        if (Number(params.msquery) === 1)
          return { recordset: [parentRow, childRow] };
        if (Number(params.msquery) === 2) return { recordset: [{ monto: 117 }] };
        return { recordset: [] };
      },
    );

    const result = await service.getDetalleVT({ idrecibo: 20001 });

    expect(executeProcedure).toHaveBeenCalledWith('[Rentas].[SP_Dvalores]', {
      msquery: 7,
      idrecibo: 20001,
    });
    expect(executeProcedure).toHaveBeenCalledWith('[Rentas].[SP_Dvalores]', {
      msquery: 1,
      id_valor: '08',
      num_val: '123',
      ano_val: '2024',
    });
    expect(executeProcedure).toHaveBeenCalledWith('[Rentas].[SP_Dvalores]', {
      msquery: 2,
      id_valor: '08',
      num_val: '123',
      ano_val: '2024',
    });
    expect(result).toEqual({
      success: true,
      data: {
        documento: 'Orden de Pago PREDIAL-123-2024',
        codigo: '000123',
        contribuyente: 'JUAN PEREZ',
        cargo: '45-2026',
        fechaRegistro: '2024-05-10',
        montoTotal: 117,
        detalles: [
          {
            isChild: false,
            periodo: '2024',
            insoluto: 100,
            reajuste: 10,
            costoEmision: 5,
            mora: 2,
            total: 117,
            groupId: 'G1',
          },
          {
            isChild: true,
            periodo: '01',
            insoluto: 60,
            reajuste: 6,
            costoEmision: 3,
            mora: 1,
            total: 70,
            groupId: 'G1',
          },
        ],
      },
    });
  });

  it('mapea las filas de detalle por posición cuando el SP no trae nombres conocidos', async () => {
    executeProcedure.mockImplementation(
      async (_sp: string, params: Record<string, any>) => {
        if (Number(params.msquery) === 7) return { recordset: [headerRow] };
        if (Number(params.msquery) === 1)
          return {
            recordset: [
              { c0: 1, c1: 0, c2: '2024', c3: 10, c4: 1, c5: 0, c6: 2, c7: 13, c8: 'G9' },
            ],
          };
        return { recordset: [{ monto: 13 }] };
      },
    );

    const result = await service.getDetalleVT({ idrecibo: 20001 });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.detalles[0]).toEqual({
        isChild: false,
        periodo: '2024',
        insoluto: 10,
        reajuste: 1,
        costoEmision: 0,
        mora: 2,
        total: 13,
        groupId: 'G9',
      });
    }
  });

  it('sin cabecera (msquery 7 vacío) devuelve error y no consulta detalle', async () => {
    executeProcedure.mockResolvedValueOnce({ recordset: [] });

    const result = await service.getDetalleVT({ idrecibo: 20001 });

    expect(result).toEqual({
      success: false,
      error: 'No se encontró la orden de pago para el recibo indicado.',
    });
    expect(executeProcedure).toHaveBeenCalledTimes(1);
  });
});

/**
 * Mantenimiento de Predio — montos de arbitrios del resumen.
 * Legacy RentasController::prediostAction ("Trae datos de los arbitrios"):
 * [Rentas].[sp_VistaPred] msquery=4 → [0] Barrido, [1] Recolección,
 * [2] Parques, [3] Serenazgo.
 */
describe('DeclaracionJuradaService.getPredioData — arbitrios', () => {
  let service: DeclaracionJuradaService;
  let executeProcedure: jest.Mock;

  beforeEach(async () => {
    executeProcedure = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeclaracionJuradaService,
        {
          provide: DatabaseService,
          useValue: {
            executeProcedure,
            query: jest.fn(),
            queryWithParams: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get<DeclaracionJuradaService>(DeclaracionJuradaService);
  });

  const baseRow = {
    codigo: '0279126',
    anno: '2026',
    cod_pred: 'P01',
    anexo: '1',
    sub_anexo: '0',
  };

  it('consulta msquery=4 y llena txtBarrido/txtRecoleccion/txtParques/txtSerenazgo', async () => {
    executeProcedure.mockImplementation(
      async (_sp: string, params: Record<string, any>) => {
        if (Number(params.msquery) === 1) return { recordset: [baseRow] };
        if (Number(params.msquery) === 4)
          return { recordset: [{ a: 12.5, b: 8, c: 0, d: 3.25 }] };
        return { recordset: [] };
      },
    );

    const result = await service.getPredioData('0279126', '2026', 'P01', '1', '0');

    expect(executeProcedure).toHaveBeenCalledWith('[Rentas].[sp_VistaPred]', {
      msquery: 4,
      codigo: '0279126',
      anno: '2026',
      cod_pred: 'P01',
      anexo: '1',
      sub_anexo: '0',
    });
    expect(result.txtBarrido).toBe('12.5');
    expect(result.txtRecoleccion).toBe('8');
    expect(result.txtParques).toBe('0');
    expect(result.txtSerenazgo).toBe('3.25');
  });

  it('sin filas en msquery=4 los arbitrios quedan vacíos', async () => {
    executeProcedure.mockImplementation(
      async (_sp: string, params: Record<string, any>) => {
        if (Number(params.msquery) === 1) return { recordset: [baseRow] };
        return { recordset: [] };
      },
    );

    const result = await service.getPredioData('0279126', '2026', 'P01', '1', '0');

    expect(result.txtBarrido).toBe('');
    expect(result.txtRecoleccion).toBe('');
    expect(result.txtParques).toBe('');
    expect(result.txtSerenazgo).toBe('');
  });
});

/**
 * Combos del modal Mantenimiento de Predio: los catálogos del SP pueden traer
 * su propia fila placeholder ("Seleccionar" / "[Seleccione]", valor vacío) y el
 * <select> ya agrega "Seleccionar...". El mapper debe descartar las filas
 * placeholder para que el desplegable muestre una sola opción vacía.
 */
describe('DeclaracionJuradaService.getPredioCombos — placeholders', () => {
  let service: DeclaracionJuradaService;
  let executeProcedure: jest.Mock;

  beforeEach(async () => {
    executeProcedure = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeclaracionJuradaService,
        {
          provide: DatabaseService,
          useValue: {
            executeProcedure,
            query: jest.fn(),
            queryWithParams: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get<DeclaracionJuradaService>(DeclaracionJuradaService);
  });

  it('descarta las filas placeholder de los catálogos y conserva las opciones reales', async () => {
    executeProcedure.mockImplementation(async () => ({
      recordset: [
        { c0: '', c1: 'Seleccionar' },
        { c0: ' ', c1: '[Seleccione]' },
        { c0: '', c1: 'Seleccionar...' },
        { c0: '01', c1: 'OPCION REAL' },
        { c0: '01', c1: 'OPCION REAL DUPLICADA' },
        { c0: '02', c1: 'OTRA OPCION' },
      ],
    }));

    const combos = await service.getPredioCombos('2026');
    const expected = [
      { value: '01', label: 'OPCION REAL' },
      { value: '02', label: 'OTRA OPCION' },
    ];

    expect(combos.cmbUso).toEqual(expected);
    expect(combos.cmbTipPredio).toEqual(expected);
    expect(combos.cb_limpieza).toEqual(expected);
    expect(combos.cb_barrido).toEqual(expected);
    expect(combos.cb_tiponivel).toEqual(expected);
    expect(combos.detalle_inst).toEqual(expected);
  });
});
