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

/**
 * Rústico endpoints — contract (Zod boundary + envelope).
 * Spec: odd/tasks/rustico.md (S2-S7, S10). T1 backend.
 */
describe('DeclaracionJuradaController — Rústico', () => {
  let controller: DeclaracionJuradaController;
  let getRusticoGrid: jest.Mock;
  let crearRustico: jest.Mock;
  let getRusticoModificar: jest.Mock;
  let grabarRustico: jest.Mock;
  let eliminarRustico: jest.Mock;
  let getRusticoArancel: jest.Mock;

  beforeEach(() => {
    getRusticoGrid = jest.fn().mockResolvedValue([]);
    crearRustico = jest.fn().mockResolvedValue(undefined);
    getRusticoModificar = jest
      .fn()
      .mockResolvedValue({ clasificaciones: [], categorias: [], actual: {} });
    grabarRustico = jest.fn().mockResolvedValue('Se grabo el terreno.');
    eliminarRustico = jest.fn().mockResolvedValue(undefined);
    getRusticoArancel = jest.fn().mockResolvedValue('1.50');
    controller = new DeclaracionJuradaController({
      getRusticoGrid,
      crearRustico,
      getRusticoModificar,
      grabarRustico,
      eliminarRustico,
      getRusticoArancel,
    } as unknown as DeclaracionJuradaService);
  });

  const query = {
    codigo: '0279126',
    anno: '2026',
    cod_pred: 'P01',
    anexo: '1',
    sub_anexo: '0',
  };

  describe('getRusticoGrid', () => {
    it('valida el query, llama al servicio con el dto parseado y devuelve el envelope', async () => {
      getRusticoGrid.mockResolvedValueOnce([
        {
          idx: '7',
          tierra: 'PASTO',
          catego: 'CATEGORIA B',
          arancel: '1.50',
          hectaria: '12.5',
          valuo: '18.75',
        },
      ]);
      const result = await controller.getRusticoGrid(query);

      expect(getRusticoGrid).toHaveBeenCalledWith(query);
      expect(result).toEqual({
        success: true,
        data: [
          {
            idx: '7',
            tierra: 'PASTO',
            catego: 'CATEGORIA B',
            arancel: '1.50',
            hectaria: '12.5',
            valuo: '18.75',
          },
        ],
      });
    });

    it('rechaza un query inválido con 400 y no consulta la grilla', async () => {
      await expect(
        controller.getRusticoGrid({ ...query, codigo: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getRusticoGrid).not.toHaveBeenCalled();
    });

    it('propaga el error del servicio con el envelope { success: false, error }', async () => {
      getRusticoGrid.mockRejectedValueOnce(new Error('SQL boomed'));
      const result = await controller.getRusticoGrid(query);
      expect(result).toEqual({ success: false, error: 'SQL boomed' });
    });
  });

  describe('grabarRustico', () => {
    it("rechaza cbClasificacion vacío con 400 y el mensaje 'Debe seleccionar la clasificacion'", async () => {
      expect.assertions(3);
      try {
        await controller.grabarRustico({
          idx: '7',
          cbClasificacion: '',
          cbinCategoria: 'B',
          txtareaterreno: '12.5',
        });
        throw new Error('expected BadRequestException');
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse();
        expect(response).toMatchObject({
          success: false,
          error: 'Debe seleccionar la clasificacion',
        });
      }
      expect(grabarRustico).not.toHaveBeenCalled();
    });

    it('valida el body, llama al servicio y devuelve el mensaje del SP', async () => {
      const result = await controller.grabarRustico({
        idx: '7',
        cbClasificacion: '03',
        cbinCategoria: 'B',
        txtareaterreno: '12.5',
      });

      expect(grabarRustico).toHaveBeenCalledWith({
        idx: '7',
        cbClasificacion: '03',
        cbinCategoria: 'B',
        txtareaterreno: '12.5',
      });
      expect(result).toEqual({
        success: true,
        data: { mensaje: 'Se grabo el terreno.' },
      });
    });
  });

  describe('crearRustico / eliminarRustico / getRusticoArancel / getRusticoModificar', () => {
    it('crearRustico valida el body y devuelve data.ok', async () => {
      const result = await controller.crearRustico(query);
      expect(crearRustico).toHaveBeenCalledWith(query);
      expect(result).toEqual({ success: true, data: { ok: true } });
    });

    it('eliminarRustico valida idx y llama al servicio', async () => {
      const result = await controller.eliminarRustico({ idx: '7' });
      expect(eliminarRustico).toHaveBeenCalledWith('7');
      expect(result).toEqual({ success: true, data: { ok: true } });
    });

    it('getRusticoArancel valida el body y devuelve el arancel', async () => {
      const result = await controller.getRusticoArancel({
        getvalue: '7',
        cbClasificacion: '03',
        cbinCategoria: 'B',
      });
      expect(getRusticoArancel).toHaveBeenCalledWith({
        getvalue: '7',
        cbClasificacion: '03',
        cbinCategoria: 'B',
      });
      expect(result).toEqual({ success: true, data: { arancel: '1.50' } });
    });

    it('getRusticoModificar parsea idpr y devuelve los combos + fila actual', async () => {
      const result = await controller.getRusticoModificar({ idpr: '7' });
      expect(getRusticoModificar).toHaveBeenCalledWith('7');
      expect(result.success).toBe(true);
    });

    it('getRusticoModificar sin idpr rechaza con 400', async () => {
      await expect(
        controller.getRusticoModificar({ idpr: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getRusticoModificar).not.toHaveBeenCalled();
    });
  });
});

/**
 * Inquilino endpoints — contract (Zod boundary + envelope).
 * Spec: odd/tasks/inquilino.md (S2-S7, S10). T1 backend.
 */
describe('DeclaracionJuradaController — Inquilino', () => {
  let controller: DeclaracionJuradaController;
  let getInquilinoGrid: jest.Mock;
  let crearInquilino: jest.Mock;
  let getInquilinoModificar: jest.Mock;
  let grabarInquilino: jest.Mock;
  let eliminarInquilino: jest.Mock;

  beforeEach(() => {
    getInquilinoGrid = jest.fn().mockResolvedValue([]);
    crearInquilino = jest.fn().mockResolvedValue(undefined);
    getInquilinoModificar = jest
      .fn()
      .mockResolvedValue({ idx: '7', codigo: '', nombre: '', areaConstruida: '', desde: '', hasta: '' });
    grabarInquilino = jest.fn().mockResolvedValue('Listoooo');
    eliminarInquilino = jest.fn().mockResolvedValue(undefined);
    controller = new DeclaracionJuradaController({
      getInquilinoGrid,
      crearInquilino,
      getInquilinoModificar,
      grabarInquilino,
      eliminarInquilino,
    } as unknown as DeclaracionJuradaService);
  });

  const query = {
    codigo: '0279126',
    anno: '2026',
    cod_pred: 'P01',
    anexo: '1',
    sub_anexo: '0',
  };

  const req = {
    headers: { 'x-forwarded-for': '10.0.0.5, 10.0.0.6' },
    ip: '127.0.0.1',
    socket: { remoteAddress: '127.0.0.1' },
    user: { username: 'jdoe' },
  } as unknown as Request & { user?: { username?: string } };

  describe('getInquilinoGrid', () => {
    it('valida el query, llama al servicio con el dto parseado y devuelve el envelope', async () => {
      getInquilinoGrid.mockResolvedValueOnce([
        {
          idx: '7',
          codigo: '12345',
          nombre: 'JUAN PEREZ',
          areaConstruida: '45.50',
          estado: '1',
          desde: '01',
          hasta: '02',
        },
      ]);
      const result = await controller.getInquilinoGrid(query);

      expect(getInquilinoGrid).toHaveBeenCalledWith(query);
      expect(result).toEqual({
        success: true,
        data: [
          {
            idx: '7',
            codigo: '12345',
            nombre: 'JUAN PEREZ',
            areaConstruida: '45.50',
            estado: '1',
            desde: '01',
            hasta: '02',
          },
        ],
      });
    });

    it('rechaza un query inválido con 400 y no consulta la grilla', async () => {
      await expect(
        controller.getInquilinoGrid({ ...query, codigo: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getInquilinoGrid).not.toHaveBeenCalled();
    });

    it('propaga el error del servicio con el envelope { success: false, error }', async () => {
      getInquilinoGrid.mockRejectedValueOnce(new Error('SQL boomed'));
      const result = await controller.getInquilinoGrid(query);
      expect(result).toEqual({ success: false, error: 'SQL boomed' });
    });
  });

  describe('grabarInquilino', () => {
    it("rechaza txtcodigoin vacío con 400 y el mensaje exacto 'Ingrese el inquilino'", async () => {
      expect.assertions(3);
      try {
        await controller.grabarInquilino(
          {
            idx: '7',
            txtcodigoin: '',
            txtareain: '45.50',
            txtdesde: '01',
            txthasta: '02',
          },
          req,
        );
        throw new Error('expected BadRequestException');
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const response = (error as BadRequestException).getResponse();
        expect(response).toMatchObject({
          success: false,
          error: 'Ingrese el inquilino',
        });
      }
      expect(grabarInquilino).not.toHaveBeenCalled();
    });

    it("rechaza txtareain vacío con 400 y el mensaje exacto 'Ingrese el area construida'", async () => {
      try {
        await controller.grabarInquilino(
          {
            idx: '7',
            txtcodigoin: '12345',
            txtareain: '',
            txtdesde: '01',
            txthasta: '02',
          },
          req,
        );
        throw new Error('expected BadRequestException');
      } catch (error) {
        const response = (error as BadRequestException).getResponse();
        expect(response).toMatchObject({
          success: false,
          error: 'Ingrese el area construida',
        });
      }
      expect(grabarInquilino).not.toHaveBeenCalled();
    });

    it('deriva el operador del JWT (mayúsculas) y la estación de x-forwarded-for, y devuelve el mensaje del SP', async () => {
      const result = await controller.grabarInquilino(
        {
          idx: '7',
          txtcodigoin: '12345',
          txtareain: '45.50',
          txtdesde: '01',
          txthasta: '02',
        },
        req,
      );

      expect(grabarInquilino).toHaveBeenCalledWith({
        idx: '7',
        txtcodigoin: '12345',
        txtareain: '45.50',
        txtdesde: '01',
        txthasta: '02',
        operador: 'JDOE',
        estacion: '10.0.0.5',
      });
      expect(result).toEqual({ success: true, data: { mensaje: 'Listoooo' } });
    });
  });

  describe('crearInquilino / eliminarInquilino / getInquilinoModificar', () => {
    it('crearInquilino valida el body y devuelve data.ok', async () => {
      const result = await controller.crearInquilino(query);
      expect(crearInquilino).toHaveBeenCalledWith(query);
      expect(result).toEqual({ success: true, data: { ok: true } });
    });

    it('eliminarInquilino valida idx y llama al servicio', async () => {
      const result = await controller.eliminarInquilino({ idx: '7' });
      expect(eliminarInquilino).toHaveBeenCalledWith('7');
      expect(result).toEqual({ success: true, data: { ok: true } });
    });

    it('getInquilinoModificar parsea idpr y devuelve la fila actual', async () => {
      const result = await controller.getInquilinoModificar({ idpr: '7' });
      expect(getInquilinoModificar).toHaveBeenCalledWith('7');
      expect(result.success).toBe(true);
    });

    it('getInquilinoModificar sin idpr rechaza con 400', async () => {
      await expect(
        controller.getInquilinoModificar({ idpr: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getInquilinoModificar).not.toHaveBeenCalled();
    });
  });
});
