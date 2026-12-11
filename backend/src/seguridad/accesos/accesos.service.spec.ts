/// <reference types="jest" />

import { AccesosService } from './accesos.service';
import { DatabaseService } from '../../database/database.service';
import { MenuService } from '../../menu/menu.service';
import { SaveAccesoDto } from './dto/save-acceso.dto';

describe('AccesosService', () => {
  let service: AccesosService;
  let db: { executeProcedure: jest.Mock };
  let menu: { invalidateAll: jest.Mock };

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

  describe('save', () => {
    it('invalidates every cached menu after creating or updating an access', async () => {
      const dto: SaveAccesoDto = {
        id_acceso: '42',
        id_acceso_old: '',
        orden: '1',
        menu: '3',
        pantalla: '1',
        nombre: 'Menú de prueba',
        icono: '',
        doform: '',
        id_objeto: 'btnGuardar',
        nestado: '1',
      };

      const result = await service.save(dto);

      expect(result).toEqual({ id_acceso: '42' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('delete', () => {
    it('invalidates every cached menu after deleting an access', async () => {
      const result = await service.delete('42');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[SP_MAcceso]',
        { busc: 4, id_acceso: '42' },
      );
      expect(result).toEqual({ id_acceso: '42' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });

    it('falls back to the requested id when the SP returns no rows', async () => {
      db.executeProcedure.mockResolvedValue({ recordset: [] });

      await expect(service.delete('99')).resolves.toEqual({ id_acceso: '99' });
      expect(menu.invalidateAll).toHaveBeenCalledTimes(1);
    });
  });
});
