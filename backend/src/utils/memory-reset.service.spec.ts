import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import { MemoryResetService } from './memory-reset.service';

function buildService(env: Record<string, string> = {}) {
  const clear = jest.fn().mockResolvedValue(undefined);
  const cache = { clear } as unknown as Cache;
  const config = {
    get: (key: string) => env[key],
  } as unknown as ConfigService;

  return { service: new MemoryResetService(config, cache), clear };
}

describe('MemoryResetService', () => {
  it('vacía el caché global al arrancar (backend en memoria)', async () => {
    const { service, clear } = buildService();

    await service.resetAll();

    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('vacía el caché global aunque el backend sea Redis', async () => {
    const { service, clear } = buildService({
      REDIS_URL: 'redis://localhost:6379',
    });

    await service.resetAll();

    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('ejecuta los cachés estáticos registrados', async () => {
    const limpiar = jest.fn();
    MemoryResetService.registerStaticCache('mapa-prueba', limpiar);
    const { service } = buildService();

    await service.resetAll();

    expect(limpiar).toHaveBeenCalledTimes(1);
  });

  it('continúa con el resto si un caché estático falla', async () => {
    const queFalla = jest.fn(() => {
      throw new Error('boom');
    });
    const queSigue = jest.fn();
    MemoryResetService.registerStaticCache('falla', queFalla);
    MemoryResetService.registerStaticCache('sigue', queSigue);
    const { service, clear } = buildService();

    await expect(service.resetAll()).resolves.toBeUndefined();

    expect(clear).toHaveBeenCalledTimes(1);
    expect(queFalla).toHaveBeenCalledTimes(1);
    expect(queSigue).toHaveBeenCalledTimes(1);
  });
});
