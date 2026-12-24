/// <reference types="jest" />

import { MultasAdministrativasService } from './multas-administrativas.service';
import { DatabaseService } from '../../database/database.service';
import { SearchMultasAdministrativasDto } from './dto/search-multas-administrativas.dto';
import { GrabarMultaAdminSchema } from './dto/multas-admin.dto';

const SP = '[Rentas].[sp_Mcontribuyente_MultasAdmin]';
const SP_MULTAS = '[Rentas].[sp_multasadmin]';

const baseDto: SearchMultasAdministrativasDto = {
  page: 1,
  pageSize: 10,
  TipoBusqueda: 'C',
  Codigo: '0200002',
  Paterno: '',
  Materno: '',
  Nombres: '',
  Razon: '',
  NumDoc: '',
};

describe('MultasAdministrativasService', () => {
  let service: MultasAdministrativasService;
  let db: { executeProcedure: jest.Mock; query: jest.Mock };

  beforeEach(() => {
    db = { executeProcedure: jest.fn(), query: jest.fn() };
    service = new MultasAdministrativasService(
      db as unknown as DatabaseService,
    );
  });

  describe('search', () => {
    it('reads the unnamed count column, pages 10 rows and maps the legacy columns', async () => {
      db.executeProcedure
        .mockResolvedValueOnce({ recordset: [{ '': 25 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              codigo: '0200002',
              num_doc: '21461856',
              nombres: 'JOSE GIL',
              paterno: 'MEDRANO',
              materno: 'CACERES',
              documento: 'DNI',
              tipo_detalle: 'NATURAL',
              cabtidad: '1 / 0',
              multa: 'SI',
              ROW: '1',
            },
          ],
        });

      const result = await service.search(baseDto);

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        1,
        SP,
        expect.objectContaining({
          busc: 6,
          tipo_busqueda: 'C',
          codigo: '0200002',
          paterno: '',
          materno: '',
          nombres: '',
          razon: '',
          num_doc: '',
        }),
      );
      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        2,
        SP,
        expect.objectContaining({ busc: 5, inicio: 1, final: 10 }),
      );
      expect(result).toEqual({
        success: true,
        total: 25,
        page: 1,
        pageSize: 10,
        totalPages: 3,
        data: [
          {
            codigo: '0200002',
            tipoContribuyente: 'NATURAL',
            documento: 'DNI',
            numDoc: '21461856',
            nombres: 'JOSE GIL',
            paterno: 'MEDRANO',
            materno: 'CACERES',
            predios: '1 / 0',
            multaAdmin: 'SI',
          },
        ],
      });
    });

    it('requests the 10-row range of the selected page', async () => {
      db.executeProcedure
        .mockResolvedValueOnce({ recordset: [{ '': 25 }] })
        .mockResolvedValueOnce({ recordset: [] });

      await service.search({ ...baseDto, page: 2 });

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        2,
        SP,
        expect.objectContaining({ busc: 5, inicio: 11, final: 20 }),
      );
    });

    it('forwards the N, R and D criteria as tipo_busqueda with their fields', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      await service.search({
        ...baseDto,
        TipoBusqueda: 'R',
        Codigo: '',
        Razon: 'SOCIEDAD',
      });

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        1,
        SP,
        expect.objectContaining({
          busc: 6,
          tipo_busqueda: 'R',
          razon: 'SOCIEDAD',
        }),
      );
    });

    it('returns an empty page without querying rows when the total is 0', async () => {
      db.executeProcedure.mockResolvedValueOnce({ recordset: [{ '': 0 }] });

      const result = await service.search({ ...baseDto, Codigo: '9999999' });

      expect(result).toEqual({
        success: true,
        data: [],
        total: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      });
      expect(db.executeProcedure).toHaveBeenCalledTimes(1);
    });

    it('returns an error envelope when the SP fails', async () => {
      db.executeProcedure.mockRejectedValue(new Error('SQL down'));

      const result = await service.search(baseDto);

      expect(result).toMatchObject({
        success: false,
        data: [],
        total: 0,
        totalPages: 0,
        error: 'Error al consultar las multas administrativas',
      });
    });
  });

  describe('mantenimiento (legacy Multasadmin)', () => {
    const multaRow = {
      codigo: '0200002',
      preimpreso: ',',
      anno_multa: 2016,
      num_multa: '0000037940 A',
      fecha_multa: '21/04/2016',
      anno_area: 2011,
      infraccion: '02SAL 1 103 2',
      monto_multa: 197.5,
      estado: 2,
      descripcion_estado: 'A',
      cantidad: 1,
      base: 3950,
      numero_multa: '0000037940',
      fecha_notificacion: '21/04/2016',
      descripcion_autoridad: 'RENATO NEYRA CABRERA',
      e_resolucion: '1',
      ROW: '1',
    };

    it('lists the multas of a contributor and slices the page in memory', async () => {
      db.executeProcedure
        .mockResolvedValueOnce({ recordset: [{ '': 2 }] })
        .mockResolvedValueOnce({
          recordset: [multaRow, { ...multaRow, numero_multa: '0000037935' }],
        });

      const result = await service.listarMultas({
        codigo: '0200002',
        page: 1,
        pageSize: 1,
      });

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        1,
        SP_MULTAS,
        expect.objectContaining({ busc: 2, codigo: '0200002' }),
      );
      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        2,
        SP_MULTAS,
        expect.objectContaining({ busc: 1, codigo: '0200002' }),
      );
      expect(result.total).toBe(2);
      expect(result.totalPages).toBe(2);
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toMatchObject({
        numeroMulta: '0000037940',
        fechaMulta: '21/04/2016',
        montoMulta: 197.5,
        estado: '2',
        base: 3950,
        eResolucion: '1',
      });
    });

    it('maps the detail of a multa (anno_multa duplicated as array)', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          {
            codigo: '0200002',
            preimpreso: ',',
            anno_multa: [2016, 2016],
            numero_multa: '0000037940',
            fecha_multa: '21/04/2016',
            anno_area: 2011,
            codigo_area: '02SAL',
            tipo_infraccion: 1,
            codigo_infraccion: 103,
            codigo_adicional: 2,
            monto_multa: 197.5,
            antecedente: ',',
            numero_notificacion: 0,
            estado: 2,
            numero_recibo: 26760656,
            cantidad: 1,
            codigo_autoridad_municipal: 1,
            base: 3950,
            factor: 5,
            fecha_notificacion: '21/04/2016',
            glosa: ',',
            e_resolucion: '1',
            fecha_notificacion2: '21/04/2016',
            n_resolucion: 'A',
            glosa_notificacion: 'A',
            tipo_infrac: 5,
            t_vehiculo: ' ',
          },
        ],
      });

      const detalle = await service.getDetalleMulta({
        codigo: '0200002',
        numeroMulta: '0000037940',
      });

      expect(detalle).toMatchObject({
        codigo: '0200002',
        annoMulta: '2016',
        codigoArea: '02SAL',
        tipoInfraccion: '1',
        codigoInfraccion: '103',
        codigoAdicional: '2',
        factor: 5,
        base: 3950,
        eResolucion: '1',
        nResolucion: 'A',
      });
    });

    it('maps the combos (authority label uses the unnamed column)', async () => {
      db.executeProcedure.mockImplementation(
        (_sp: string, params: { busc?: number }) => {
          if (params.busc === 7) {
            return Promise.resolve({
              recordset: [{ codigo_autoridad: 26, '': 'AH-ALEX' }],
            });
          }
          return Promise.resolve({
            recordset: [{ codigo: '01COM', descripcion: '01COM - LICENCIAS' }],
          });
        },
      );
      db.query.mockResolvedValue({
        recordset: [{ codigo: '2', descripcion: 'ACTIVO' }],
      });

      const combos = await service.getCombos();

      expect(combos.autoridades).toEqual([{ value: '26', label: 'AH-ALEX' }]);
      expect(combos.areas).toEqual([
        { value: '01COM', label: '01COM - LICENCIAS' },
      ]);
      expect(combos.estados).toEqual([{ value: '2', label: 'ACTIVO' }]);
    });

    it('gets the UIT of the year', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [{ valor_uit: 3950 }],
      });

      await expect(service.getUit({ anno: '2016' })).resolves.toBe(3950);
    });

    it('inserts a regular multa with the parsed infraccion code', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });
      const dto = GrabarMultaAdminSchema.parse({
        codigo: '0200002',
        codigoAutoridadMunicipal: '1',
        fechaMulta: '2016-04-21',
        preimpreso: ',',
        codigoArea: '02SAL',
        codigoInfraccion: '02SAL:1:103:2:1:5.00',
        cantidad: 1,
        base: 3950,
        factor: 5,
        montoTotal: 197.5,
        estado: '2',
        operador: 'tester',
        estacion: 'PC-TEST',
      });

      const result = await service.grabar(dto);

      expect(result.success).toBe(true);
      expect(db.executeProcedure).toHaveBeenCalledWith(
        SP_MULTAS,
        expect.objectContaining({
          busc: 3,
          codigo: '0200002',
          codigo_area: '02SAL',
          tipo_infraccion: '1',
          codigo_infraccion: '103',
          codigo_adicional: '2',
          cantidad: '1',
          base: '3950',
          factor: 5,
          monto_multa: 197.5,
          e_resolucion: '',
          operador: 'tester',
          estacion: 'PC-TEST',
        }),
      );
    });

    it('updates an existing multa with the modification audit fields', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });
      const dto = GrabarMultaAdminSchema.parse({
        codigo: '0200002',
        numeroMulta: '0000037940',
        codigoAutoridadMunicipal: '1',
        fechaMulta: '2016-04-21',
        preimpreso: ',',
        codigoArea: '02SAL',
        codigoInfraccion: '02SAL:1:103:2:1:5.00',
        base: 3950,
        factor: 5,
        montoTotal: 197.5,
        estado: '2',
        operador: 'tester',
        estacion: 'PC-TEST',
      });

      await service.grabar(dto);

      const [, params] = db.executeProcedure.mock.calls[0] as [
        string,
        Record<string, unknown>,
      ];
      expect(params).toMatchObject({
        busc: 4,
        numero_multa: '0000037940',
        usuario_id_mod: 'tester',
        ip_mod: 'PC-TEST',
      });
      expect(params).not.toHaveProperty('operador');
    });

    it('saves the guardiania flow with the legacy fixed infraccion', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });
      const dto = GrabarMultaAdminSchema.parse({
        codigo: '0200002',
        codigoAutoridadMunicipal: '1',
        fechaMulta: '2016-04-21',
        preimpreso: ',',
        estado: '2',
        esGuardiania: true,
        vehiculo: 'M',
        diasInternado: 3,
        valorDia: 15,
        montoInternamiento: 45,
      });

      await service.grabar(dto);

      expect(db.executeProcedure).toHaveBeenCalledWith(
        SP_MULTAS,
        expect.objectContaining({
          busc: 3,
          codigo_area: '10TRP',
          tipo_infraccion: '2',
          codigo_infraccion: '956',
          codigo_adicional: '10',
          cantidad: '1',
          base: '3',
          factor: 15,
          monto_multa: 45,
          t_vehiculo: 'M',
        }),
      );
    });

    it('soft-deletes a multa through busc=6', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      const result = await service.eliminar({
        codigo: '0200002',
        numeroMulta: '0000037940',
      });

      expect(result).toEqual({
        success: true,
        message: 'se elimino correctamente',
      });
      expect(db.executeProcedure).toHaveBeenCalledWith(SP_MULTAS, {
        busc: 6,
        numero_multa: '0000037940',
        codigo: '0200002',
      });
    });
  });

  describe('combos de infraccion', () => {
    const SP_TIPOS = '[dbo].[stpMultas_Qry_Tipo_Infracciones]';
    const SP_DETALLE = '[dbo].[stpMultas_Qry_Detalle_Tipo_Infracciones]';

    it('returns tipo options as legacy `area:tipo` values', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          { codigo: '02SAL:1', descripcion: '1 - SALUBRIDAD' },
          { codigo: '02SAL:2', descripcion: '2 - HIGIENE' },
        ],
      });

      const result = await service.getTiposInfraccion({
        codigoArea: '02SAL',
        annoArea: '',
      });

      expect(db.executeProcedure).toHaveBeenCalledWith(SP_TIPOS, {
        anno_area: '',
        codigo_area: '02SAL',
      });
      expect(result).toEqual([
        { value: '02SAL:1', label: '1 - SALUBRIDAD' },
        { value: '02SAL:2', label: '2 - HIGIENE' },
      ]);
    });

    it('splits the legacy `area:tipo` value when loading the infraction detail', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          {
            codigo: '02SAL:1:101:2:1:15.00',
            descripcion: '101 - CARECER DEL CARNET DE SANIDAD',
          },
        ],
      });

      const result = await service.getDetalleInfraccion({
        codigoArea: '02SAL',
        annoArea: '',
        tipoInfraccion: '02SAL:1',
        idTipocontri: '01',
      });

      expect(db.executeProcedure).toHaveBeenCalledWith(SP_DETALLE, {
        anno_area: '',
        codigo_area: '02SAL',
        tipo_infraccion: 1,
        id_tipocontri: '01',
      });
      expect(result).toEqual([
        {
          value: '02SAL:1:101:2:1:15.00',
          label: '101 - CARECER DEL CARNET DE SANIDAD',
        },
      ]);
    });

    it('accepts a bare numeric tipo and skips the SP for non numeric values', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      await service.getDetalleInfraccion({
        codigoArea: '02SAL',
        annoArea: '2011',
        tipoInfraccion: '2',
        idTipocontri: '01',
      });
      expect(db.executeProcedure).toHaveBeenCalledWith(
        SP_DETALLE,
        expect.objectContaining({ tipo_infraccion: 2, anno_area: '2011' }),
      );

      db.executeProcedure.mockClear();
      const invalid = await service.getDetalleInfraccion({
        codigoArea: '02SAL',
        annoArea: '',
        tipoInfraccion: 'XYZ',
        idTipocontri: '01',
      });
      expect(invalid).toEqual([]);
      expect(db.executeProcedure).not.toHaveBeenCalled();
    });
  });
});
