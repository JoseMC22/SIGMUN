import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DatabaseService } from '../database/database.service';
import {
  SpMenuModuleResult,
  SpMenuSubmoduleResult,
  MenuModuleResponse,
  MenuSubmenuResponse,
} from './dto/menu.dto';

const MENU_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos
// El índice de claves de submenús vive 5 min más que las entradas que
// indexa, para que siempre pueda invalidarlas antes de que caduquen.
const MENU_INDEX_TTL_MS = MENU_CACHE_TTL_MS + 5 * 60 * 1000;

@Injectable()
export class MenuService {
  private readonly logger = new Logger(MenuService.name);

  constructor(
    private readonly db: DatabaseService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async getModules(vlogin: string): Promise<MenuModuleResponse[]> {
    const cacheKey = `menu:modules:${vlogin}`;

    const cached = await this.cacheManager.get<MenuModuleResponse[]>(cacheKey);
    if (cached) return cached;

    try {
      const result = await this.db.executeProcedure<SpMenuModuleResult>(
        '[Acceso].[sp_LogOut]',
        { buscar: 4, parametro: vlogin },
      );

      const records = result.recordset ?? [];
      const modules = records.map((row) => ({
        id: row.id_acceso.trim(),
        title: row.nombre.trim(),
      }));

      await this.cacheManager.set(cacheKey, modules, MENU_CACHE_TTL_MS);
      return modules;
    } catch (error) {
      this.logger.error(`Error al obtener módulos para ${vlogin}`, error);
      throw error;
    }
  }

  /** Clave de caché de submenús de un usuario para un módulo. */
  private submenuCacheKey(vlogin: string, moduleId: string): string {
    return `menu:submenus:${vlogin}:${moduleId}`;
  }

  /** Clave del índice que lista los submenús cacheados de un usuario. */
  private submenuIndexKey(vlogin: string): string {
    return `menu:submenu-keys:${vlogin}`;
  }

  /**
   * Registra la clave de un submenú cacheado en el índice del usuario,
   * para poder invalidarla en logout (cache-manager no soporta borrado
   * por patrón). Best-effort: si falla, el TTL de 30 min caduca la
   * entrada igual.
   */
  private async indexSubmenuCache(
    vlogin: string,
    moduleId: string,
  ): Promise<void> {
    try {
      const indexKey = this.submenuIndexKey(vlogin);
      const existing = [...((await this.cacheManager.get<string[]>(indexKey)) ?? [])];
      if (!existing.includes(moduleId)) {
        existing.push(moduleId);
      }
      // Se refresca el TTL del índice en cada escritura para que siempre
      // sobreviva a las entradas de submenú que indexa.
      await this.cacheManager.set(indexKey, existing, MENU_INDEX_TTL_MS);
    } catch (error) {
      this.logger.warn(
        `No se pudo indexar la clave de submenú de ${vlogin}/${moduleId}: ${error}`,
      );
    }
  }

  async getSubmenus(
    moduleId: string,
    vlogin: string,
  ): Promise<MenuSubmenuResponse[]> {
    const cacheKey = this.submenuCacheKey(vlogin, moduleId);

    const cached = await this.cacheManager.get<MenuSubmenuResponse[]>(cacheKey);
    if (cached) return cached;

    try {
      const result = await this.db.executeProcedure<SpMenuSubmoduleResult>(
        '[Acceso].[sp_LogOut]',
        { buscar: 8, parametro: moduleId, password: vlogin },
      );

      const records = result.recordset ?? [];
      const submenus = records.map((row) => ({
        id: row.id_acceso.trim(),
        title: row.nombre.trim(),
        path: row.doform2?.trim() ?? '',
        icon: row.icono?.trim() ?? '',
        form: row.formulario?.trim() ?? '',
      }));

      await this.cacheManager.set(cacheKey, submenus, MENU_CACHE_TTL_MS);
      await this.indexSubmenuCache(vlogin, moduleId);
      return submenus;
    } catch (error) {
      this.logger.error(
        `Error al obtener submenús del módulo ${moduleId} para ${vlogin}`,
        error,
      );
      throw error;
    }
  }

  async getAllAccessiblePaths(vlogin: string): Promise<string[]> {
    const cacheKey = `menu:paths:${vlogin}`;

    const cached = await this.cacheManager.get<string[]>(cacheKey);
    if (cached) return cached;

    try {
      const modules = await this.getModules(vlogin);

      const results = await Promise.all(
        modules.map((mod) => this.getSubmenus(mod.id, vlogin)),
      );

      const paths = results
        .flat()
        .map((sub) => sub.path)
        .filter(Boolean);

      await this.cacheManager.set(cacheKey, paths, MENU_CACHE_TTL_MS);
      return paths;
    } catch (error) {
      this.logger.error(
        `Error al obtener paths accesibles para ${vlogin}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Elimina todas las claves de caché de menú para un usuario (vlogin).
   * Se ejecuta en el logout para que el próximo login recargue el menú
   * desde la base de datos (con los cambios de los maestros de menús)
   * sin necesidad de reiniciar el backend.
   * Claves que se limpian:
   * - menu:modules:${vlogin}
   * - menu:submenus:${vlogin}:* (todos los módulos, vía índice)
   * - menu:paths:${vlogin}
   */
  async clearUserMenuCache(vlogin: string): Promise<void> {
    try {
      // 1) Submenús: una clave por módulo; se borran vía el índice porque
      //    cache-manager no soporta borrado por patrón.
      const indexedModuleIds =
        (await this.cacheManager.get<string[]>(this.submenuIndexKey(vlogin))) ??
        [];
      await Promise.all(
        indexedModuleIds.map((moduleId) =>
          this.cacheManager.del(this.submenuCacheKey(vlogin, moduleId)),
        ),
      );
      await this.cacheManager.del(this.submenuIndexKey(vlogin));
      // 2) Módulos y paths.
      await this.cacheManager.del(`menu:modules:${vlogin}`);
      await this.cacheManager.del(`menu:paths:${vlogin}`);
      this.logger.log(
        `Caché de menú limpiado para usuario: ${vlogin} (${indexedModuleIds.length} módulos con submenús)`,
      );
    } catch (error) {
      this.logger.error(`Error al limpiar caché de menú para ${vlogin}`, error);
    }
  }
}
