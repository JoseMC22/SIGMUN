import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';

/**
 * Limpieza del estado en memoria al arrancar el backend.
 *
 * Orden de arranque (ver main.ts):
 *   1. NestFactory.create()  → los módulos se inicializan (pool SQL Server, NAS).
 *   2. MemoryResetService.resetAll() → vacía el caché global (Redis o memoria)
 *      y los cachés estáticos registrados por los servicios.
 *   3. La app queda escuchando; cada petición lee datos frescos de la BD.
 *
 * Un servicio con estado en memoria (Map/Set/arreglo estático) que necesite
 * limpiarse al reiniciar se registra así:
 *
 *   MemoryResetService.registerStaticCache('mi-cache', () => {
 *     miMap.clear();
 *   });
 */
@Injectable()
export class MemoryResetService {
  private readonly logger = new Logger(MemoryResetService.name);

  /** Cachés estáticos registrados por servicios con estado en memoria. */
  private static readonly staticCaches = new Map<
    string,
    () => void | Promise<void>
  >();

  constructor(
    private readonly config: ConfigService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  /**
   * Limpia (1) el caché global del CacheManager —respaldado por Redis o por
   * memoria— y (2) los cachés estáticos registrados por los servicios.
   */
  async resetAll(): Promise<void> {
    await this.resetCacheManager();
    await this.resetStaticCaches();
  }

  private async resetCacheManager(): Promise<void> {
    const backend = this.config.get<string>('REDIS_URL') ? 'Redis' : 'memoria';

    try {
      await this.cache.clear();
      this.logger.log(`CacheManager (${backend}): caché vaciado al arrancar.`);
    } catch (error) {
      this.logger.error(
        `Error al vaciar el CacheManager (${backend}): ${(error as Error).message}`,
      );
    }
  }

  private async resetStaticCaches(): Promise<void> {
    if (MemoryResetService.staticCaches.size === 0) return;

    for (const [name, cleanup] of MemoryResetService.staticCaches) {
      try {
        await cleanup();
        this.logger.log(`Cache estático "${name}" limpiado.`);
      } catch (error) {
        this.logger.error(
          `Error al limpiar el caché estático "${name}": ${(error as Error).message}`,
        );
      }
    }
  }

  /** Registra un caché estático para que se limpie al arrancar. */
  static registerStaticCache(
    name: string,
    cleanup: () => void | Promise<void>,
  ): void {
    MemoryResetService.staticCaches.set(name, cleanup);
  }
}
