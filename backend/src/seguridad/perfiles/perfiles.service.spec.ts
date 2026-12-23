/// <reference types="jest" />

import { PerfilesService } from './perfiles.service';
import { DatabaseService } from '../../database/database.service';
import { ObjectAccessService } from '../object-access/object-access.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { MenuService } from '../../menu/menu.service';

describe('PerfilesService', () => {
  let service: PerfilesService;
  let db: { executeProcedure: jest.Mock };
  let objectAccess: { invalidateAndNotify: jest.Mock };
  let usuarios: { getLoginsByPerfil: jest.Mock };
  let menu: { invalidateUsers: jest.Mock; invalidateAll: jest.Mock };

  beforeEach(() => {
    db = {
      executeProcedure: jest.fn().mockResolvedValue({ recordset: [] }),
    };
    objectAccess = { invalidateAndNotify: jest.fn() };
    usuarios = {
      getLoginsByPerfil: jest.fn().mockResolvedValue(['alice', 'bob']),
    };
    menu = {
      invalidateUsers: jest.fn(),
      invalidateAll: jest.fn(),
    };
    service = new PerfilesService(
      db as unknown as DatabaseService,
      objectAccess as unknown as ObjectAccessService,
      usuarios as unknown as UsuariosService,
      menu as unknown as MenuService,
    );
  });

  describe('search', () => {
    it('reads the total from the unnamed count column and pages 10 rows at a time', async () => {
      // El SP @busc=6 devuelve la columna del total sin nombre: { "": 62 }.
      db.executeProcedure
        .mockResolvedValueOnce({ recordset: [{ '': 62 }] })
        .mockResolvedValueOnce({
          recordset: [
            { id_perfil: '7', nombre: 'Perfil', nestado: '1', ROW: 1 },
          ],
        });

      const result = await service.search({
        page: 1,
        pageSize: 10,
      });

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        1,
        '[Acceso].[sp_TblPerfil]',
        expect.objectContaining({ busc: 6 }),
      );
      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        2,
        '[Acceso].[sp_TblPerfil]',
        expect.objectContaining({ busc: 5, inicio: 1, final: 10 }),
      );
      expect(result.total).toBe(62);
      expect(result.totalPages).toBe(7);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
    });
  });

  describe('toggleAccesoPermiso', () => {
    it('persists the toggle and invalidates the menu of every user of the profile', async () => {
      await service.toggleAccesoPermiso('7', '42', '1', '42');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[sp_TblPerfil]',
        expect.objectContaining({
          busc: 9,
          id_perfil: '7',
          id_acceso: '42',
          bacceso: '1',
        }),
      );
      expect(usuarios.getLoginsByPerfil).toHaveBeenCalledWith('7');
      expect(menu.invalidateUsers).toHaveBeenCalledWith(['alice', 'bob']);
      expect(objectAccess.invalidateAndNotify).toHaveBeenCalledWith('42', [
        'alice',
        'bob',
      ]);
    });

    it('still invalidates when the profile has no active users', async () => {
      usuarios.getLoginsByPerfil.mockResolvedValue([]);

      await service.toggleAccesoPermiso('7', '42', '0', '42');

      expect(menu.invalidateUsers).toHaveBeenCalledWith([]);
      expect(objectAccess.invalidateAndNotify).toHaveBeenCalledWith('42', []);
    });
  });

  describe('delete', () => {
    it('invalidates the menu of the users of the deleted profile', async () => {
      await service.delete('7');

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[sp_TblPerfil]',
        { busc: 3, id_perfil: '7' },
      );
      expect(menu.invalidateUsers).toHaveBeenCalledWith(['alice', 'bob']);
    });
  });
});
