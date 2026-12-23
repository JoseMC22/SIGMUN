/// <reference types="jest" />

import { UsuariosService } from './usuarios.service';
import { DatabaseService } from '../../database/database.service';
import { MenuService } from '../../menu/menu.service';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';

const updateDto: UpdateUsuarioDto = {
  busc: '2',
  id_usuario: '5',
  area: '1',
  nombres: 'Ana',
  apellidos: 'Pérez',
  id_doc: 'DNI',
  num_doc: '12345678',
  vlogin: 'aperez',
  password: '',
  confir: '',
  cargo: 'Analista',
  cajero: '0',
  caja: '',
  id_perfil: '7',
  nestado: '1',
};

describe('UsuariosService', () => {
  let service: UsuariosService;
  let db: { executeProcedure: jest.Mock; query: jest.Mock };
  let menu: { invalidateUsers: jest.Mock };

  beforeEach(() => {
    db = {
      query: jest.fn().mockResolvedValue({ recordset: [] }),
      executeProcedure: jest.fn().mockImplementation(
        // El SP de detalle (@busc='9') devuelve el login previo.
        (_sp: string, params: { busc?: string | number }) => {
          if (String(params.busc) === '9') {
            return Promise.resolve({
              recordset: [
                {
                  nombres: 'Ana',
                  apellidos: 'Pérez',
                  area: '1',
                  vlogin: 'aperez.old',
                  id_perfil: '6',
                  id_doc: 'DNI',
                  num_doc: '12345678',
                  cargo: 'Analista',
                  cajero: 0,
                  nestado: 1,
                },
              ],
            });
          }
          return Promise.resolve({ recordset: [] });
        },
      ),
    };
    menu = { invalidateUsers: jest.fn().mockResolvedValue(undefined) };
    service = new UsuariosService(
      db as unknown as DatabaseService,
      menu as unknown as MenuService,
    );
  });

  describe('search', () => {
    it('reads the total from the unnamed count column and pages 10 rows at a time', async () => {
      // El SP @busc=6 devuelve la columna del total sin nombre: { "": 315 }.
      db.executeProcedure
        .mockResolvedValueOnce({ recordset: [{ '': 315 }] })
        .mockResolvedValueOnce({
          recordset: [
            {
              id_usuario: '5',
              nombre: 'Ana Pérez',
              area: '1',
              perfil: 'Perfil',
              vlogin: 'aperez',
              nestado: '1',
              ROW: 1,
            },
          ],
        });

      const result = await service.search({
        page: 1,
        pageSize: 10,
      });

      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        1,
        '[Acceso].[sp_TblUsuarios]',
        expect.objectContaining({ busc: 6 }),
      );
      expect(db.executeProcedure).toHaveBeenNthCalledWith(
        2,
        '[Acceso].[sp_TblUsuarios]',
        expect.objectContaining({ busc: 5, inicio: 1, final: 10 }),
      );
      expect(result.total).toBe(315);
      expect(result.totalPages).toBe(32);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
    });
  });

  describe('updateUsuario', () => {
    it('invalidates the menu for both the new and the previous login', async () => {
      await service.updateUsuario(updateDto);

      expect(db.executeProcedure).toHaveBeenCalledWith(
        '[Acceso].[sp_TblUsuarios]',
        expect.objectContaining({ busc: '2', id_usuario: '5' }),
      );
      expect(menu.invalidateUsers).toHaveBeenCalledWith([
        'aperez',
        'aperez.old',
      ]);
    });

    it('still invalidates the new login when the detail lookup fails', async () => {
      db.executeProcedure.mockImplementation(
        (_sp: string, params: { busc?: string | number }) =>
          String(params.busc) === '9'
            ? Promise.reject(new Error('SP down'))
            : Promise.resolve({ recordset: [] }),
      );

      await service.updateUsuario(updateDto);

      expect(menu.invalidateUsers).toHaveBeenCalledWith(['aperez']);
    });
  });

  describe('getLoginsByPerfil', () => {
    it('returns the logins reported by the query', async () => {
      db.query.mockResolvedValue({
        recordset: [{ vlogin: 'aperez' }, { vlogin: 'jperez' }],
      });

      await expect(service.getLoginsByPerfil('7')).resolves.toEqual([
        'aperez',
        'jperez',
      ]);
    });
  });
});
