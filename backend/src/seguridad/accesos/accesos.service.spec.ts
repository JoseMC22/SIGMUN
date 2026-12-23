/// <reference types="jest" />

import { AccesosService } from './accesos.service';
import { DatabaseService } from '../../database/database.service';
import { MenuService } from '../../menu/menu.service';
import { SaveAccesoDto } from './dto/save-acceso.dto';

describe('AccesosService', () => {
  let service: AccesosService;
  let db: { executeProcedure: jest.Mock };
  let menu: { invalidateAll: jest.Mock };

  const baseDto: SaveAccesoDto = {
    id_acceso: '42',
    id_acceso_old: '',
    orden: 'M',
    orden_old: '',
    menu: '3',
    pantalla: '1',
    nombre: 'Menú de prueba',
    icono: '',
    doform: '',
    id_objeto: 'btnGuardar',
    nestado: '1',
  };

  beforeEach(() => {
    db = {
      executeProcedure: jest
        .fn()
        .mockResolvedValue({ recordset: [{ id_acceso: '42' }] }),
    };
    menu = { invalidateAll: jest.fn().mockResolvedValue(undefined) };
    service = new AccesosService(
      db as unknown as DatabaseService,
      menu as unknown as MenuService,
    );
  });

  describe('getById', () => {
    it('filters by id_acceso + orden, the real primary key', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          {
            id_acceso: '02.03.01',
            orden: 'O',
            nombre: 'Pagos Entradas / Pagar',
            id_objeto: 'btnPagar',
            icono: '',
            doform: '',
            nestado: 1,
          },
        ],
      });

      const result = await service.getById('02.03.01', 'O');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        { busc: 3, id_acceso: '02.03.01', orden: 'O' },
      );
      expect(result?.orden).toBe('O');
    });

    it('keeps the previous behaviour when orden is not provided', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      await service.getById('02.03.01');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        { busc: 3, id_acceso: '02.03.01', orden: '' },
      );
    });
  });

  describe('save', () => {
    it('invalidates every cached menu after creating or updating an access', async () => {
      const result = await service.save(baseDto);

      expect(result).toEqual({ id_acceso: '42' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });

    it('sends the original orden when editing so only that row is updated', async () => {
      await service.save({
        ...baseDto,
        id_acceso: '02.03.01',
        id_acceso_old: '02.03.01',
        orden: 'O',
        orden_old: 'M',
      });

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        expect.objectContaining({
          busc: 2,
          id_acceso: '02.03.01',
          acceso_antiguo: '02.03.01',
          orden_antiguo: 'M',
          orden: 'O',
        }),
      );
    });

    it('assumes the orden did not change when the client omits orden_old', async () => {
      await service.save({
        ...baseDto,
        id_acceso_old: '02.03.01',
        orden: 'M',
        orden_old: '',
      });

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        expect.objectContaining({ orden_antiguo: 'M' }),
      );
    });

    it('does not filter by orden when inserting', async () => {
      await service.save(baseDto);

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        expect.objectContaining({ busc: 1, orden_antiguo: '' }),
      );
    });
  });

  describe('delete', () => {
    it('invalidates every cached menu after deleting an access', async () => {
      const result = await service.delete('42');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        { busc: 4, id_acceso: '42', orden: '' },
      );
      expect(result).toEqual({ id_acceso: '42' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });

    it('soft-deletes only the row matching id_acceso + orden', async () => {
      await service.delete('02.03.01', 'O');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        { busc: 4, id_acceso: '02.03.01', orden: 'O' },
      );
    });

    it('falls back to the requested id when the SP returns no rows', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      await expect(service.delete('99')).resolves.toEqual({ id_acceso: '99' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });
  });
});
