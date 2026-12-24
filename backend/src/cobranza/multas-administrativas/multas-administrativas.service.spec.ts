/// <reference types="jest" />

import { MultasAdministrativasService } from './multas-administrativas.service';
import { DatabaseService } from '../../database/database.service';
import { SearchMultasAdministrativasDto } from './dto/search-multas-administrativas.dto';

const SP = '[Rentas].[sp_Mcontribuyente_MultasAdmin]';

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
  let db: { executeProcedure: jest.Mock };

  beforeEach(() => {
    db = { executeProcedure: jest.fn() };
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
});
