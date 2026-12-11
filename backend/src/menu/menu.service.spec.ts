/// <reference types="jest" />

import { MenuService } from './menu.service';
import { DatabaseService } from '../database/database.service';
import { Cache } from 'cache-manager';

type CacheMock = {
  get: jest.Mock;
  set: jest.Mock;
  del: jest.Mock;
};

function createCacheMock(): CacheMock & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    get: jest.fn((key: string) => Promise.resolve(store.get(key))),
    set: jest.fn((key: string, value: unknown) => {
      store.set(key, value);
      return Promise.resolve(value);
    }),
    del: jest.fn((key: string) => Promise.resolve(store.delete(key))),
  };
}

describe('MenuService', () => {
  let service: MenuService;
  let db: { executeProcedure: jest.Mock };
  let cache: ReturnType<typeof createCacheMock>;

  beforeEach(() => {
    db = {
      executeProcedure: jest.fn((_sp: string, params: { buscar: number }) => {
        if (params.buscar === 4) {
          return Promise.resolve({
            recordset: [{ id_acceso: ' 1 ', nombre: ' Módulo Uno ' }],
          });
        }
        if (params.buscar === 8) {
          return Promise.resolve({
            recordset: [
              {
                id_acceso: '10',
                nombre: 'Submenú',
                doform2: 'submenu-page',
                icono: 'icon',
                formulario: 'form',
              },
            ],
          });
        }
        return Promise.resolve({ recordset: [] });
      }),
    };
    cache = createCacheMock();
    service = new MenuService(
      db as unknown as DatabaseService,
      cache as unknown as Cache,
    );
  });

  describe('getModules', () => {
    it('caches modules per user', async () => {
      const first = await service.getModules('alice');
      const second = await service.getModules('alice');

      expect(first).toEqual([{ id: '1', orden: 'M', title: 'Módulo Uno' }]);
      expect(second).toEqual(first);
      expect(db.executeProcedure).toHaveBeenCalledTimes(1);
    });

    it('keeps the same id_acceso as two rows when orden differs', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          { id_acceso: '02.03.01', nombre: 'Reportes', orden: 'M' },
          {
            id_acceso: '02.03.01',
            nombre: 'Pagos Entradas / Pagar',
            orden: 'O',
          },
        ],
      });

      const modules = await service.getModules('alice');

      expect(modules).toEqual([
        { id: '02.03.01', orden: 'M', title: 'Reportes' },
        { id: '02.03.01', orden: 'O', title: 'Pagos Entradas / Pagar' },
      ]);
    });

    it('collapses rows that repeat the same id_acceso + orden pair', async () => {
      db.executeProcedure.mockResolvedValue({
        recordset: [
          { id_acceso: '1', nombre: 'Módulo Uno', orden: 'M' },
          { id_acceso: '1', nombre: 'Módulo Uno', orden: 'M' },
        ],
      });

      const modules = await service.getModules('alice');

      expect(modules).toHaveLength(1);
    });

    it('keeps independent cache entries per user', async () => {
      await service.getModules('alice');
      await service.getModules('bob');

      expect(db.executeProcedure).toHaveBeenCalledTimes(2);
    });
  });

  describe('invalidateUser', () => {
    it('forces a refetch for that user only', async () => {
      await service.getModules('alice');
      await service.getModules('bob');

      await service.invalidateUser('alice');

      await service.getModules('alice');
      await service.getModules('bob');

      // alice refetched, bob still cached
      expect(db.executeProcedure).toHaveBeenCalledTimes(3);
    });

    it('invalidates cached submenus for the user', async () => {
      await service.getSubmenus('1', 'alice');
      await service.getSubmenus('1', 'alice');
      expect(db.executeProcedure).toHaveBeenCalledTimes(1);

      await service.invalidateUser('alice');

      await service.getSubmenus('1', 'alice');
      expect(db.executeProcedure).toHaveBeenCalledTimes(2);
    });

    it('keeps separate submenu caches when the same id has another orden', async () => {
      await service.getSubmenus('02.03.01', 'alice', 'M');
      await service.getSubmenus('02.03.01', 'alice', 'O');

      expect(db.executeProcedure).toHaveBeenCalledTimes(2);
    });

    it('ignores an empty login', async () => {
      await expect(service.invalidateUser('')).resolves.toBeUndefined();
      expect(cache.set).not.toHaveBeenCalled();
    });
  });

  describe('invalidateUsers', () => {
    it('invalidates every user in the list', async () => {
      await service.getModules('alice');
      await service.getModules('bob');

      await service.invalidateUsers(['alice', 'bob', 'alice']);

      await service.getModules('alice');
      await service.getModules('bob');

      expect(db.executeProcedure).toHaveBeenCalledTimes(4);
    });
  });

  describe('invalidateAll', () => {
    it('forces a refetch for every user', async () => {
      await service.getModules('alice');
      await service.getModules('bob');

      await service.invalidateAll();

      await service.getModules('alice');
      await service.getModules('bob');

      expect(db.executeProcedure).toHaveBeenCalledTimes(4);
    });
  });

  describe('clearUserMenuCache', () => {
    it('forces a refetch of modules, submenus and paths on the next call', async () => {
      await service.getModules('alice');
      await service.getSubmenus('1', 'alice');
      await service.getAllAccessiblePaths('alice');

      const callsBefore = db.executeProcedure.mock.calls.length;
      await service.clearUserMenuCache('alice');

      await service.getModules('alice');
      await service.getSubmenus('1', 'alice');
      await service.getAllAccessiblePaths('alice');

      expect(db.executeProcedure.mock.calls.length).toBeGreaterThan(
        callsBefore,
      );
    });

    it('does not fail when the user has no cached menu', async () => {
      await expect(
        service.clearUserMenuCache('sin-cache'),
      ).resolves.toBeUndefined();
    });
  });

  describe('getAllAccessiblePaths', () => {
    it('returns the paths of all accessible submenus and caches them', async () => {
      const first = await service.getAllAccessiblePaths('alice');
      const callsAfterFirst = db.executeProcedure.mock.calls.length;
      const second = await service.getAllAccessiblePaths('alice');

      expect(first).toEqual(['submenu-page']);
      expect(second).toEqual(first);
      expect(db.executeProcedure.mock.calls.length).toBe(callsAfterFirst);
    });

    it('recomputes paths after the user cache is invalidated', async () => {
      await service.getAllAccessiblePaths('alice');
      await service.invalidateUser('alice');

      await service.getAllAccessiblePaths('alice');

      // modules + submenus fetched twice
      expect(db.executeProcedure).toHaveBeenCalledTimes(4);
    });
  });

  describe('error handling', () => {
    it('does not throw when the cache fails while invalidating', async () => {
      cache.set.mockRejectedValueOnce(new Error('cache down'));

      await expect(service.invalidateUser('alice')).resolves.toBeUndefined();
    });
  });
});
