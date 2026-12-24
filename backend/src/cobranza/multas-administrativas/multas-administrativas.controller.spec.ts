import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MultasAdministrativasController } from './multas-administrativas.controller';
import { MultasAdministrativasService } from './multas-administrativas.service';

describe('MultasAdministrativasController', () => {
  let controller: MultasAdministrativasController;

  const mockService = {
    search: jest.fn(),
    getDetalleInfraccion: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MultasAdministrativasController],
      providers: [
        { provide: MultasAdministrativasService, useValue: mockService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MultasAdministrativasController>(
      MultasAdministrativasController,
    );
  });

  it('serves both the plural route and the multas-administrativas_in alias', () => {
    const paths = Reflect.getMetadata(
      PATH_METADATA,
      MultasAdministrativasController,
    ) as string[];

    expect(paths).toEqual([
      'cobranza/multas-administrativas',
      'cobranza/multas-administrativas_in',
    ]);
  });

  it('parses the body and delegates the search to the service', async () => {
    const response = {
      success: true,
      data: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };
    mockService.search.mockResolvedValue(response);

    const result = await controller.search({
      TipoBusqueda: 'C',
      Codigo: '0200002',
    });

    expect(mockService.search).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        pageSize: 10,
        TipoBusqueda: 'C',
        Codigo: '0200002',
        Paterno: '',
        Materno: '',
        Nombres: '',
        Razon: '',
        NumDoc: '',
      }),
    );
    expect(result).toBe(response);
  });

  it('rejects an invalid TipoBusqueda with BadRequestException', () => {
    expect(() => controller.search({ TipoBusqueda: 'X' })).toThrow(
      BadRequestException,
    );
    expect(mockService.search).not.toHaveBeenCalled();
  });

  it('rejects pagination values out of range', () => {
    expect(() =>
      controller.search({ TipoBusqueda: 'C', pageSize: 500 }),
    ).toThrow(BadRequestException);
    expect(() => controller.search({ TipoBusqueda: 'C', page: 0 })).toThrow(
      BadRequestException,
    );
  });

  it('rejects unsafe characters in text filters (dynamic SQL in the SP)', () => {
    expect(() =>
      controller.search({ TipoBusqueda: 'N', Nombres: "JOSE' OR 1=1 --" }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.search({ TipoBusqueda: 'C', Codigo: '02A0002' }),
    ).toThrow(BadRequestException);
    expect(mockService.search).not.toHaveBeenCalled();
  });

  it('accepts the legacy area:tipo option value in detalle-infraccion', async () => {
    mockService.getDetalleInfraccion.mockResolvedValue([]);

    const result = await controller.detalleInfraccion({
      codigoArea: '02SAL',
      annoArea: '',
      tipoInfraccion: '02SAL:1',
      idTipocontri: '01',
    });

    expect(mockService.getDetalleInfraccion).toHaveBeenCalledWith({
      codigoArea: '02SAL',
      annoArea: '',
      tipoInfraccion: '02SAL:1',
      idTipocontri: '01',
    });
    expect(result).toEqual([]);
  });
});
