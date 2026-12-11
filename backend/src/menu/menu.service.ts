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
const MENU_EPOCH_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas
const GLOBAL_MENU_EPOCH_KEY = 'menu:epoch:global';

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

      const records = result.recordset ?? [];
      const modules = records.map((row) => ({
        id: row.id_acceso.trim(),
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
  ): Promise<MenuSubmenuResponse[]> {
    const scope = await this.cacheScope(vlogin);
    const cacheKey = `menu:submenus:${scope}:${vlogin}:${moduleId}`;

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

  private userEpochKey(vlogin: string): string {
    return `menu:epoch:${vlogin}`;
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
