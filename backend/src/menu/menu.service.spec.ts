import { Test } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { MenuService } from './menu.service';
import { DatabaseService } from '../database/database.service';

/**
 * Cache en memoria que registra cada clave borrada, para verificar
 * la invalidación completa del caché de menú.
 */
class FakeCache {
  private readonly store = new Map<string, unknown>();
  readonly deletedKeys: string[] = [];

  async get<T>(key: string): Promise<T | undefined> {
    return this.store.get(key) as T | undefined;
  }

  async set(key: string, value: unknown, _ttl?: number): Promise<void> {
    this.store.set(key, value);
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
    this.deletedKeys.push(key);
  }
}

const SUBMENU_ROWS = [
  {
    id_acceso: 'MOD1-1 ',
    nombre: 'Maestro De Contribuyentes',
    doform: '',
    doform2: 'dashboard/administracion-tributaria/maestro-contribuyentes',
    icono: 'users',
    formulario: '',
  },
];

describe('MenuService', () => {
  let service: MenuService;
  let cache: FakeCache;
  let executeProcedure: jest.Mock;

  beforeEach(async () => {
    cache = new FakeCache();
    executeProcedure = jest.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        MenuService,
        { provide: CACHE_MANAGER, useValue: cache },
        {
          provide: DatabaseService,
          useValue: { executeProcedure },
        },
      ],
    }).compile();

    service = moduleRef.get<MenuService>(MenuService);
  });

  describe('getSubmenus', () => {
    it('registra la clave del submenú en el índice del usuario al cachear', async () => {
      executeProcedure.mockResolvedValue({ recordset: SUBMENU_ROWS });

      await service.getSubmenus('MOD1', 'juser');

      const indexed = await cache.get<string[]>('menu:submenu-keys:juser');
      expect(indexed).toContain('MOD1');
    });

    it('sirve desde caché en la segunda consulta sin ir a la base de datos', async () => {
      executeProcedure.mockResolvedValue({ recordset: SUBMENU_ROWS });

      await service.getSubmenus('MOD1', 'juser');
      await service.getSubmenus('MOD1', 'juser');

      expect(executeProcedure).toHaveBeenCalledTimes(1);
    });
  });

  describe('clearUserMenuCache', () => {
    it('borra módulos, paths, todos los submenús indexados y el índice', async () => {
      executeProcedure.mockResolvedValue({ recordset: SUBMENU_ROWS });

      // Poblar el caché de menú: módulos + submenús de dos módulos + paths
      await service.getSubmenus('MOD1', 'juser');
      await service.getSubmenus('MOD2', 'juser');
      await cache.set('menu:modules:juser', [{ id: 'MOD1', title: 'Maestros' }]);
      await cache.set('menu:paths:juser', ['dashboard/x']);

      await service.clearUserMenuCache('juser');

      expect(cache.deletedKeys).toEqual(
        expect.arrayContaining([
          'menu:submenus:juser:MOD1',
          'menu:submenus:juser:MOD2',
          'menu:submenu-keys:juser',
          'menu:modules:juser',
          'menu:paths:juser',
        ]),
      );
      // Nada de lo borrado debe quedar en el store
      expect(await cache.get('menu:submenus:juser:MOD1')).toBeUndefined();
      expect(await cache.get('menu:submenus:juser:MOD2')).toBeUndefined();
      expect(await cache.get('menu:submenu-keys:juser')).toBeUndefined();
    });

    it('no falla cuando el usuario no tiene caché de menú previo', async () => {
      await expect(service.clearUserMenuCache('sin-cache')).resolves.toBeUndefined();
    });
  });
});
