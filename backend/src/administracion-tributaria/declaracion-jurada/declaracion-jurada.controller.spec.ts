import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { DeclaracionJuradaController } from './declaracion-jurada.controller';
import type { EliminarAcogimientoDto } from './dto/eliminar-acogimiento.dto';
import type { DeclaracionJuradaService } from './declaracion-jurada.service';

/**
 * Eliminar Acogimiento endpoint — contract (Zod boundary + operator from JWT).
 * Spec: odd/tasks/eliminar-acogimiento.md (S4, S6, S8).
 */
describe('DeclaracionJuradaController.eliminarAcogimiento', () => {
  let controller: DeclaracionJuradaController;
  let eliminarAcogimiento: jest.Mock;

  beforeEach(() => {
    eliminarAcogimiento = jest.fn().mockResolvedValue({
      success: true,
      message: 'Se Eliminó correctamente el(los) Acogimiento(s).',
    });
    controller = new DeclaracionJuradaController({
      eliminarAcogimiento,
    } as unknown as DeclaracionJuradaService);
  });

  const req = {
    headers: { 'x-forwarded-for': '10.0.0.5, 10.0.0.6' },
    ip: '127.0.0.1',
    socket: { remoteAddress: '127.0.0.1' },
    user: { username: 'jdoe' },
  } as unknown as Request & { user?: { username?: string } };

  it('rechaza un body inválido con 400 y el envelope de error', async () => {
    await expect(
      controller.eliminarAcogimiento(
        { idrecibo: 'abc' } as unknown as EliminarAcogimientoDto,
        req,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(eliminarAcogimiento).not.toHaveBeenCalled();

    try {
      await controller.eliminarAcogimiento(
        { idrecibo: '' } as unknown as EliminarAcogimientoDto,
        req,
      );
      throw new Error('expected BadRequestException');
    } catch (error) {
      const response = (error as BadRequestException).getResponse();
      expect(response).toMatchObject({ success: false });
      expect(typeof (response as { error: string }).error).toBe('string');
    }
  });

  it('toma el operador del JWT (mayúsculas) y la estación del request, y devuelve el mensaje en data', async () => {
    const result = await controller.eliminarAcogimiento(
      { idrecibo: '20001' } as unknown as EliminarAcogimientoDto,
      req,
    );

    expect(eliminarAcogimiento).toHaveBeenCalledWith({
      idrecibo: 20001,
      operador: 'JDOE',
      estacion: '10.0.0.5',
    });
    expect(result).toEqual({
      success: true,
      data: { message: 'Se Eliminó correctamente el(los) Acogimiento(s).' },
    });
  });

  it('propaga el error del servicio con el envelope { success: false, error }', async () => {
    eliminarAcogimiento.mockResolvedValueOnce({
      success: false,
      error: 'No tienes Permiso para Eliminar Acogimientos (01.01.43).',
    });

    const result = await controller.eliminarAcogimiento(
      { idrecibo: 20001 },
      req,
    );

    expect(result).toEqual({
      success: false,
      error: 'No tienes Permiso para Eliminar Acogimientos (01.01.43).',
    });
  });
});

describe('DeclaracionJuradaController.getDetalleVT', () => {
  let controller: DeclaracionJuradaController;
  let getDetalleVT: jest.Mock;

  beforeEach(() => {
    getDetalleVT = jest.fn().mockResolvedValue({ success: true, data: {} });
    controller = new DeclaracionJuradaController({
      getDetalleVT,
    } as unknown as DeclaracionJuradaService);
  });

  it('rechaza idrecibo inválido con 400 y envelope { success:false, error }', async () => {
    await expect(
      controller.getDetalleVT({ idrecibo: 'abc' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.getDetalleVT({})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(getDetalleVT).not.toHaveBeenCalled();
  });

  it('pasa el idrecibo numérico al servicio y devuelve su resultado', async () => {
    const result = await controller.getDetalleVT({ idrecibo: '20001' });

    expect(getDetalleVT).toHaveBeenCalledWith({ idrecibo: 20001 });
    expect(result).toEqual({ success: true, data: {} });
  });
});
