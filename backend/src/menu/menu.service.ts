import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DatabaseService } from '../database/database.service';
import {
  SpMenuModuleResult,
  SpMenuSubmoduleResult,
  MenuModuleResponse,
  MenuSubmenuResponse,
  MenuGroupResponse,
} from './dto/menu.dto';

const MENU_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos
const MENU_EPOCH_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas
const GLOBAL_MENU_EPOCH_KEY = 'menu:epoch:global';
// sp_LogOut @busc=4 y @busc=8 filtran acc.orden = 'M', pero no devuelven la
// columna: la PK de MAcceso es (id_acceso, orden) y el menú siempre es 'M'.
const MENU_ORDEN = 'M';

/** Clave estable de una fila de menú: la PK es (id_acceso, orden). */
export function menuItemKey(id: string, orden: string): string {
  return `${id}|${orden}`;
}

/**
 * Cache del menú por usuario.
 *
 * Las claves incluyen una "época" (global + por usuario). Invalidar es
 * simplemente rotar la época: las claves viejas quedan huérfanas y expiran
 * solas por TTL, sin necesidad de enumerar claves (soporta Redis y memoria).
 */
@Injectable()
export class MenuService {
  private readonly logger = new Logger(MenuService.name);

  constructor(
    private readonly db: DatabaseService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async getModules(vlogin: string): Promise<MenuModuleResponse[]> {
    const scope = await this.cacheScope(vlogin);
    const cacheKey = `menu:modules:${scope}:${vlogin}`;

    const cached = await this.cacheManager.get<MenuModuleResponse[]>(cacheKey);
    if (cached) return cached;

    try {
      const result = await this.db.executeProcedure<SpMenuModuleResult>(
        '[Acceso].[sp_LogOut]',
        { buscar: 4, parametro: vlogin },
      );

      const records = this.uniqueItems(result.recordset ?? []);
      const modules = records.map((row) => ({
        id: row.id_acceso.trim(),
        orden: row.orden?.trim() || MENU_ORDEN,
        title: row.nombre.trim(),
      }));

      await this.cacheManager.set(cacheKey, modules, MENU_CACHE_TTL_MS);
      return modules;
    } catch (error) {
      this.logger.error('Error al obtener módulos del menú', error);
      throw error;
    }
  }

  async getSubmenus(
    moduleId: string,
    vlogin: string,
    orden: string = MENU_ORDEN,
  ): Promise<MenuGroupResponse[]> {
    const scope = await this.cacheScope(vlogin);
    const cacheKey = `menu:submenus:${scope}:${vlogin}:${menuItemKey(moduleId, orden)}`;

    const cached = await this.cacheManager.get<MenuGroupResponse[]>(cacheKey);
    if (cached) return cached;

    try {
      const result = await this.db.executeProcedure<SpMenuSubmoduleResult>(
        '[Acceso].[sp_LogOut]',
        { buscar: 8, parametro: moduleId, password: vlogin },
      );

      const records = this.uniqueItems(result.recordset ?? []);
      const submenus = this.groupSubmenus(
        records.map((row) => ({
          id: row.id_acceso.trim(),
          orden: row.orden?.trim() || MENU_ORDEN,
          title: row.nombre.trim(),
          path: row.doform2?.trim() ?? '',
          icon: row.icono?.trim() ?? '',
          form: row.formulario?.trim() ?? '',
        })),
      );

      await this.cacheManager.set(cacheKey, submenus, MENU_CACHE_TTL_MS);
      return submenus;
    } catch (error) {
      this.logger.error(
        `Error al obtener submenús del módulo ${moduleId}`,
        error,
      );
      throw error;
    }
  }

  async getAllAccessiblePaths(vlogin: string): Promise<string[]> {
    const scope = await this.cacheScope(vlogin);
    const cacheKey = `menu:paths:${scope}:${vlogin}`;

    const cached = await this.cacheManager.get<string[]>(cacheKey);
    if (cached) return cached;

    try {
      const modules = await this.getModules(vlogin);

      const groups = await Promise.all(
        modules.map((mod) => this.getSubmenus(mod.id, vlogin, mod.orden)),
      );

      const paths = groups
        .flat()
        .flatMap((group) => [
          group.path,
          ...group.children.map((child) => child.path),
        ])
        .filter(Boolean);

      await this.cacheManager.set(cacheKey, paths, MENU_CACHE_TTL_MS);
      return paths;
    } catch (error) {
      this.logger.error('Error al obtener paths accesibles del menú', error);
      throw error;
    }
  }

  /**
   * Invalida el menú cacheado de un usuario rotando su época.
   */
  async invalidateUser(vlogin: string): Promise<void> {
    if (!vlogin) return;
    await this.resetEpoch(this.userEpochKey(vlogin));
  }

  /**
   * Invalida el menú cacheado de varios usuarios.
   */
  async invalidateUsers(vlogins: string[]): Promise<void> {
    const unique = [...new Set(vlogins.filter(Boolean))];
    await Promise.all(unique.map((vlogin) => this.invalidateUser(vlogin)));
  }

  /**
   * Invalida el menú de todos los usuarios (cambios en la definición
   * de accesos/menús).
   */
  async invalidateAll(): Promise<void> {
    await this.resetEpoch(GLOBAL_MENU_EPOCH_KEY);
  }

  /**
   * Limpia el menú cacheado de un usuario en el logout.
   * Se mantiene como alias de invalidateUser para los llamadores de AuthService.
   */
  async clearUserMenuCache(vlogin: string): Promise<void> {
    await this.invalidateUser(vlogin);
  }

  /**
   * Arma los dos niveles que cuelgan del módulo: grupos XX.YY.00 con sus
   * pantallas XX.YY.ZZ. Si el SP no devuelve la fila del grupo pero sí sus
   * hijos, se sintetiza un grupo para no perder pantallas.
   */
  private groupSubmenus(rows: MenuSubmenuResponse[]): MenuGroupResponse[] {
    const groups = new Map<string, MenuGroupResponse>();
    const leaves: MenuSubmenuResponse[] = [];

    for (const row of rows) {
      if (row.id.slice(-2) === '00') {
        groups.set(row.id, { ...row, children: [] });
      } else {
        leaves.push(row);
      }
    }

    for (const leaf of leaves) {
      const groupId = `${leaf.id.slice(0, 5)}.00`;
      let group = groups.get(groupId);
      if (!group) {
        group = {
          id: groupId,
          orden: leaf.orden,
          title: groupId,
          path: '',
          icon: '',
          form: '',
          children: [],
        };
        groups.set(groupId, group);
      }
      group.children.push(leaf);
    }

    return [...groups.values()]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((group) => ({
        ...group,
        children: group.children.sort((a, b) => a.id.localeCompare(b.id)),
      }));
  }

  private userEpochKey(vlogin: string): string {
    return `menu:epoch:${vlogin}`;
  }

  /**
   * Descarta filas repetidas usando la PK real (id_acceso, orden).
   * El DISTINCT del SP deduplica solo por id_acceso, así que un mismo código
   * con tipos distintos ('M' y 'O') tiene que sobrevivir como dos filas.
   */
  private uniqueItems<T extends { id_acceso: string; orden?: string }>(
    rows: T[],
  ): T[] {
    const seen = new Set<string>();
    return rows.filter((row) => {
      const key = menuItemKey(
        row.id_acceso.trim(),
        row.orden?.trim() || MENU_ORDEN,
      );
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private createEpoch(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private async getOrCreateEpoch(key: string): Promise<string> {
    const current = await this.cacheManager.get<string>(key);
    if (current) return current;

    const created = this.createEpoch();
    await this.cacheManager.set(key, created, MENU_EPOCH_TTL_MS);
    return created;
  }

  private async cacheScope(vlogin: string): Promise<string> {
    const [globalEpoch, userEpoch] = await Promise.all([
      this.getOrCreateEpoch(GLOBAL_MENU_EPOCH_KEY),
      this.getOrCreateEpoch(this.userEpochKey(vlogin)),
    ]);
    return `${globalEpoch}:${userEpoch}`;
  }

  private async resetEpoch(key: string): Promise<void> {
    try {
      await this.cacheManager.set(key, this.createEpoch(), MENU_EPOCH_TTL_MS);
    } catch {
      this.logger.warn('No se pudo invalidar el caché de menú');
    }
  }
}
