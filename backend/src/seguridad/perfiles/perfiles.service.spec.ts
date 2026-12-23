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
