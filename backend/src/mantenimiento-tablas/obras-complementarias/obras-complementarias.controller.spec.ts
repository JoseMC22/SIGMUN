import 'reflect-metadata';
import * as os from 'os';
import { BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ObrasComplementariasController } from './obras-complementarias.controller';
import { ObrasComplementariasService } from './obras-complementarias.service';

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba un rechazo');
}

describe('ObrasComplementariasController', () => {
  let controller: ObrasComplementariasController;

  const mockService = {
    years: jest.fn(),
    search: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  type CreateArgs = Parameters<ObrasComplementariasController['create']>;
  const requestWith = (username: string | undefined): CreateArgs[1] =>
    ({
      user: username === undefined ? undefined : { username },
    }) as unknown as CreateArgs[1];

  const key = { id_instala: '001', anno: '2027', categ: 'A1' };
  const data = {
    instala: 'Obra complementaria',
    uni_med: 'UND',
    valor: 123.45,
    descri_gener: 'Descripción general',
  };
  const body = { anno: '2027', categ: 'A1', ...data };
  const normalizedData = {
    instala: 'OBRA COMPLEMENTARIA',
    uni_med: 'UND',
    valor: 123.45,
    descri_gener: 'DESCRIPCIÓN GENERAL',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(os, 'hostname').mockReturnValue('SERVIDOR-01');

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ObrasComplementariasController],
      providers: [
        { provide: ObrasComplementariasService, useValue: mockService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ObrasComplementariasController>(
      ObrasComplementariasController,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('expone el prefijo acordado y aplica JwtAuthGuard a todo el controller', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, ObrasComplementariasController),
    ).toBe('mantenimiento-tablas/obras-complementarias');
    const guards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, ObrasComplementariasController) ?? [];
    expect(guards).toContain(JwtAuthGuard);
  });

  it('delega GET years sin parámetros', async () => {
    mockService.years.mockResolvedValueOnce({ years: ['2027'] });

    await expect(controller.years()).resolves.toEqual({ years: ['2027'] });
    expect(mockService.years).toHaveBeenCalledWith();
  });

  it('valida GET search y conserva categ omitido como filtro ausente', async () => {
    mockService.search.mockResolvedValueOnce({ data: [] });

    await controller.search({ anno: '2027' });

    expect(mockService.search).toHaveBeenCalledWith({ anno: '2027' });
  });

  it('normaliza categ vacío a null en GET search', async () => {
    mockService.search.mockResolvedValueOnce({ data: [] });

    await controller.search({ anno: '2027', categ: ' ' });

    expect(mockService.search).toHaveBeenCalledWith({
      anno: '2027',
      categ: null,
    });
  });

  it('rechaza query inválida con el envelope canónico y sin tocar el servicio', async () => {
    const error = await captureError(controller.search({ anno: '27' }));

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getStatus()).toBe(400);
    expect((error as BadRequestException).getResponse()).toEqual({
      code: 'validation_error',
      message: 'Validation failed',
      details: {
        errors: [{ path: 'anno', message: 'El año debe tener 4 dígitos' }],
      },
    });
    expect(mockService.search).not.toHaveBeenCalled();
  });

  it('crea con la clave normalizada y auditoría JWT/hostname limitada a 25 caracteres', async () => {
    jest.spyOn(os, 'hostname').mockReturnValue('H'.repeat(40));
    mockService.create.mockResolvedValueOnce({ message: 'ok', row: {} });

    await controller.create(
      { ...body, categ: '' },
      requestWith('u'.repeat(40)),
    );

    expect(mockService.create).toHaveBeenCalledWith(
      { anno: '2027', categ: null, ...normalizedData },
      'u'.repeat(25),
      'H'.repeat(25),
    );
  });

  it('actualiza con key y data separados, sin permitir cambiar la clave', async () => {
    mockService.update.mockResolvedValueOnce({ message: 'ok', row: {} });

    await controller.update(
      { key: { ...key, categ: null }, data },
      requestWith('mvaez'),
    );

    expect(mockService.update).toHaveBeenCalledWith(
      { key: { ...key, categ: null }, data: normalizedData },
      'mvaez',
      'SERVIDOR-01',
    );
  });

  it('desactiva con la key en el body y registra la auditoría del servidor', async () => {
    mockService.remove.mockResolvedValueOnce({ message: 'ok' });

    await controller.remove({ key }, requestWith('mvaez'));

    expect(mockService.remove).toHaveBeenCalledWith(
      key,
      'mvaez',
      'SERVIDOR-01',
    );
  });

  it.each([
    ['instala', { ...body, instala: 'x'.repeat(201) }],
    ['uni_med', { ...body, uni_med: 'x'.repeat(16) }],
    ['valor', { ...body, valor: 10000000000 }],
    ['descri_gener', { ...body, descri_gener: 'x'.repeat(201) }],
  ])('rechaza %s fuera del esquema con el envelope canónico', async (path, input) => {
    const error = await captureError(
      controller.create(input, requestWith('mvaez')),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      code: 'validation_error',
      message: 'Validation failed',
      details: { errors: [{ path }] },
    });
    expect(mockService.create).not.toHaveBeenCalled();
  });
});
