import { Controller, Post, Get, Param, Query, Body, Req, UseGuards, BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { ZodError } from 'zod';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import {
  DeclaracionJuradaService,
  GenerarDeudaEstado,
} from './declaracion-jurada.service';
import {
  SearchDeclaracionJuradaSchema,
  SearchDeclaracionJuradaDto,
} from './dto/search-declaracion-jurada.dto';
import {
  ContribuyenteListItem,
  ContribuyenteDireccionItem,
  ContribuyentePlacaItem,
  PaginatedResponse,
  AdquirienteGridItem,
  TipoDocumentoOption,
  TipoContribuyenteOption,
  SubTipoContribuyenteOption,
  DistritoOption,
  MviaItem,
  BuscarContribuyenteResult,
  ValidarRepresentanteResult,
  GuardarContribuyenteResult,
  GuardarRepresentanteResult,
  VincularRepresentanteResult,
  EditarContribuyenteResult,
  EliminarContribuyenteResult,
  ObtenerRepresentantesResult,
  ObtenerPropietariosResult,
  EditarRepresentanteResult,
  EliminarRepresentanteResult,
  EstadoCuentaFiltrosResult,
  EstadoCuentaReciboRow,
  GenerarLiquidacionDJResult,
  LiquidacionReporteData,
  VerPagosData,
  DeudaConsolidadoData,
  GenerarDeudaConcepto,
  PeriodoAnno,
  PeriodoDetalle,
  PredioDJItem,
  HojaResumenCombosResult,
  HojaResumenEditarResult,
  GuardarHojaResumenResult,
  DeterminacionResult,
  PredioCombosResult,
  GuardarPredioResult,
  PredioPisoGridItem,
  PredioInstalGridItem,
  PredioDocGridItem,
  PredioDataResult,
  ValorPisoResult,
} from './dto/declaracion-jurada.types';
import {
  EstadoCuentaRecibosSchema,
  EstadoCuentaRecibosDto,
} from './dto/estado-cuenta-recibos.dto';
import {
  DeudaConsolidadoSchema,
  DeudaConsolidadoDto,
} from './dto/deuda-consolidado.dto';
import {
  GenerarDeudaConceptoSchema,
  GenerarDeudaConceptoDto,
} from './dto/generar-deuda-concepto.dto';
import {
  GenerarDeudaGuardarSchema,
  GenerarDeudaGuardarDto,
} from './dto/generar-deuda-guardar.dto';
import {
  GenerarLiquidacionDJSchema,
  GenerarLiquidacionDJDto,
} from './dto/estado-cuenta-liquidacion.dto';
import {
  EliminarAcogimientoSchema,
  EliminarAcogimientoDto,
} from './dto/eliminar-acogimiento.dto';
import {
  DetalleVtSchema,
  DetalleVtDto,
  DetalleVtResult,
} from './dto/detalle-vt.dto';
import {
  CondicionConvenioSchema,
  CondicionConvenioDto,
  FraccionarInicialSchema,
  FraccionarInicialDto,
  FraccionarCuotasSchema,
  FraccionarCuotasDto,
  FraccionarApoderadoSchema,
  FraccionarApoderadoDto,
  SimuladoConvenioSchema,
  SimuladoConvenioDto,
  GenerarConvenioSchema,
  GenerarConvenioDto,
  ConvenioReporteSchema,
  ConvenioReporteDto,
  ListadoFraccSchema,
  ListadoFraccDto,
  AnularConvenioSchema,
  AnularConvenioDto,
  ReporteFraccionamientosConsultaSchema,
  ReporteFraccionamientosConsultaDto,
} from './dto/fraccionar.dto';
import {
  GuardarContribuyenteSchema,
  GuardarContribuyenteDto,
} from './dto/guardar-contribuyente.dto';
import {
  GuardarRepresentanteSchema,
  GuardarRepresentanteDto,
} from './dto/guardar-representante.dto';
import {
  VincularRepresentanteSchema,
  VincularRepresentanteDto,
} from './dto/vincular-representante.dto';
import {
  EliminarContribuyenteSchema,
  EliminarContribuyenteDto,
} from './dto/eliminar-contribuyente.dto';
import {
  EliminarRepresentanteSchema,
  EliminarRepresentanteDto,
} from './dto/eliminar-representante.dto';
import {
  GuardarHojaResumenSchema,
  GuardarHojaResumenDto,
} from './dto/guardar-hoja-resumen.dto';
import {
  GuardarPredioSchema,
  GuardarPredioDto,
} from './dto/guardar-predio.dto';
import {
  DeterminacionIpSchema,
  DeterminacionIpDto,
  DeterminacionArbitriosSchema,
  DeterminacionArbitriosDto,
} from './dto/determinacion.dto';
import {
  BajaPredioSchema,
  BajaPredioDto,
  RestaurarBajaSchema,
  RestaurarBajaDto,
} from './dto/baja-predio.dto';
import {
  RusticoPredioSchema,
  RusticoIdxSchema,
  RusticoModificarQuerySchema,
  RusticoGrabarSchema,
  RusticoArancelSchema,
  type RusticoPredioDto,
  type RusticoIdxDto,
  type RusticoModificarQueryDto,
  type RusticoGrabarDto,
  type RusticoArancelDto,
  type RusticoGridRow,
  type RusticoModificarData,
} from './dto/rustico.dto';
import {
  InquilinoPredioSchema,
  InquilinoIdxSchema,
  InquilinoModificarQuerySchema,
  InquilinoGrabarSchema,
  type InquilinoPredioDto,
  type InquilinoIdxDto,
  type InquilinoModificarQueryDto,
  type InquilinoGrabarDto,
  type InquilinoGridRow,
  type InquilinoActual,
} from './dto/inquilino.dto';

@Controller('declaracion-jurada')
@UseGuards(JwtAuthGuard)
export class DeclaracionJuradaController {
  constructor(private readonly service: DeclaracionJuradaService) {}

  @Post('search')
  async search(
    @Body() dto: SearchDeclaracionJuradaDto,
  ): Promise<PaginatedResponse<ContribuyenteListItem | ContribuyenteDireccionItem | ContribuyentePlacaItem>> {
    let parsed: SearchDeclaracionJuradaDto;
    try {
      parsed = SearchDeclaracionJuradaSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    return this.service.search(parsed);
  }

  // ── Combos para el modal de registro ──────────────────────

  @Get('combos/tipos-documento')
  async getTiposDocumento(): Promise<{ success: true; data: TipoDocumentoOption[] }> {
    const data = await this.service.getTiposDocumento();
    return { success: true, data };
  }

  @Get('combos/tipos-contribuyente')
  async getTiposContribuyente(): Promise<{ success: true; data: TipoContribuyenteOption[] }> {
    const data = await this.service.getTiposContribuyente();
    return { success: true, data };
  }

  @Get('combos/subtipos-contribuyente')
  async getSubTiposContribuyente(
    @Query('idTipoContri') idTipoContri: string,
  ): Promise<{ success: true; data: SubTipoContribuyenteOption[] }> {
    const data = await this.service.getSubTiposContribuyente(idTipoContri ?? '');
    return { success: true, data };
  }

  @Get('combos/distritos')
  async getDistritos(): Promise<{ success: true; data: DistritoOption[] }> {
    const data = await this.service.getDistritos();
    return { success: true, data };
  }

  // ── Combos Datos Domicilio Fiscal ────────────────────────

  @Get('combos/tipos-interior')
  async getTiposInterior(): Promise<{ success: true; data: { value: string; label: string }[] }> {
    const data = await this.service.getTiposInterior();
    return { success: true, data };
  }

  @Get('combos/tipos-edificacion')
  async getTiposEdificacion(): Promise<{ success: true; data: { value: string; label: string }[] }> {
    const data = await this.service.getTiposEdificacion();
    return { success: true, data };
  }

  @Get('combos/tipos-ingreso')
  async getTiposIngreso(): Promise<{ success: true; data: { value: string; label: string }[] }> {
    const data = await this.service.getTiposIngreso();
    return { success: true, data };
  }

  @Get('combos/tipos-agrupamiento')
  async getTiposAgrupamiento(): Promise<{ success: true; data: { value: string; label: string }[] }> {
    const data = await this.service.getTiposAgrupamiento();
    return { success: true, data };
  }

  // ── Búsqueda de vías (modal Domicilio Fiscal) ────────────

  @Get('search-vias')
  async searchVias(
    @Query('nombre_via') nombreVia: string,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
  ): Promise<PaginatedResponse<MviaItem>> {
    const pageNum = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const size = Math.min(50, Math.max(1, parseInt(pageSize ?? '10', 10) || 10));
    return this.service.searchVias(nombreVia ?? '', pageNum, size);
  }

  // ── Buscar contribuyente por nº documento (modal Representante) ──

  @Get('buscar-contribuyente')
  async buscarContribuyente(
    @Query('num_doc') numDoc: string,
  ): Promise<{ success: true; data: BuscarContribuyenteResult } | { success: false; error: string }> {
    try {
      const data = await this.service.buscarContribuyentePorDoc(numDoc ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al buscar contribuyente.',
      };
    }
  }

  // ── Obtener contribuyente por código (modal Editar Contribuyente) ──

  @Get('buscar-por-codigo')
  async buscarPorCodigo(
    @Query('codigo') codigo: string,
  ): Promise<{ success: true; data: EditarContribuyenteResult } | { success: false; error: string }> {
    try {
      const data = await this.service.buscarPorCodigo(codigo ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al obtener el contribuyente.',
      };
    }
  }

  // ── Validar si requiere representante (modal Nuevo Contribuyente) ──

  @Get('validar-representante')
  async validarRepresentante(
    @Query('num_doc') numDoc: string,
  ): Promise<{ success: true; data: ValidarRepresentanteResult } | { success: false; error: string }> {
    try {
      const data = await this.service.validarRepresentante(numDoc ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al validar representante.',
      };
    }
  }

  // ── Validar si requiere representante por código (modal Representante) ──

  @Get('validar-representante-por-codigo')
  async validarRepresentantePorCodigo(
    @Query('codigo') codigo: string,
  ): Promise<{ success: true; data: ValidarRepresentanteResult } | { success: false; error: string }> {
    try {
      const data = await this.service.validarRepresentantePorCodigo(codigo ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al validar representante por código.',
      };
    }
  }

  // ── Guardar contribuyente (modal Nuevo Contribuyente) ──

  @Post('guardar')
  async guardar(
    @Body() dto: GuardarContribuyenteDto,
  ): Promise<{ success: true; data: GuardarContribuyenteResult } | { success: false; error: string }> {
    let parsed: GuardarContribuyenteDto;
    try {
      parsed = GuardarContribuyenteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.guardar(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al guardar contribuyente.',
      };
    }
  }

  // ── Guardar representante (modal Representante) ──

  @Post('guardar-representante')
  async guardarRepresentante(
    @Body() dto: GuardarRepresentanteDto,
  ): Promise<{ success: true; data: GuardarRepresentanteResult } | { success: false; error: string }> {
    let parsed: GuardarRepresentanteDto;
    try {
      parsed = GuardarRepresentanteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.guardarRepresentante(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al guardar representante.',
      };
    }
  }

  // ── Vincular representante con contribuyente ──

  @Post('vincular-representante')
  async vincularRepresentante(
    @Body() dto: VincularRepresentanteDto,
  ): Promise<{ success: true; data: VincularRepresentanteResult } | { success: false; error: string }> {
    let parsed: VincularRepresentanteDto;
    try {
      parsed = VincularRepresentanteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.vincularRepresentante(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al vincular representante.',
      };
    }
  }

  // ── Obtener datos + representantes (modal Representantes) ──

  @Get('representantes')
  async representantes(
    @Query('codigo') codigo: string,
  ): Promise<{ success: true; data: ObtenerRepresentantesResult } | { success: false; error: string }> {
    try {
      const data = await this.service.obtenerRepresentantes(codigo ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al obtener representantes.',
      };
    }
  }

  // ── Obtener propietarios del predio (modal Propietarios) ──
  @Get('propietarios')
  async propietarios(
    @Query('cod_pred') cod_pred: string,
  ): Promise<{ success: true; data: ObtenerPropietariosResult } | { success: false; error: string }> {
    try {
      const data = await this.service.obtenerPropietarios(cod_pred ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al obtener propietarios.',
      };
    }
  }

  // ── Obtener representante por id (modal Editar Representante) ──

  @Get('representante-por-id')
  async representantePorId(
    @Query('id') id: string,
  ): Promise<{ success: true; data: EditarRepresentanteResult } | { success: false; error: string }> {
    try {
      const data = await this.service.obtenerRepresentante(id ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al obtener el representante.',
      };
    }
  }

  // ── Eliminar contribuyente (sp_Mcontribuyente @busc=3) ──

  @Post('eliminar')
  async eliminar(
    @Body() dto: EliminarContribuyenteDto,
  ): Promise<{ success: true; data: EliminarContribuyenteResult } | { success: false; error: string }> {
    let parsed: EliminarContribuyenteDto;
    try {
      parsed = EliminarContribuyenteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.eliminar(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al eliminar contribuyente.',
      };
    }
  }

  // ── Eliminar representante (sp_Mrepresentante @busc=7) ──

  @Post('eliminar-representante')
  async eliminarRepresentante(
    @Body() dto: EliminarRepresentanteDto,
  ): Promise<{ success: true; data: EliminarRepresentanteResult } | { success: false; error: string }> {
    let parsed: EliminarRepresentanteDto;
    try {
      parsed = EliminarRepresentanteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.eliminarRepresentante(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al eliminar representante.',
      };
    }
  }

  // ── Estado de Cuenta (modal): filtros por contribuyente ──
  // store_caja_framework @msquery=5|6|15|20|21, @codigo

  @Get('estado-cuenta/filtros')
  async getEstadoCuentaFiltros(
    @Query('codigo') codigo: string,
  ): Promise<
    { success: true; data: EstadoCuentaFiltrosResult } | { success: false; error: string }
  > {
    try {
      const data = await this.service.getEstadoCuentaFiltros(codigo ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener los filtros del estado de cuenta.',
      };
    }
  }

  // ── Estado de Cuenta (modal): recibos grid ("Mostrar") ──
  // Caja.sp_EstCta_Rentas family (base / coactivo / sin multa / amnistía).

  @Post('estado-cuenta/recibos')
  async getEstadoCuentaRecibos(
    @Body() dto: EstadoCuentaRecibosDto,
  ): Promise<
    { success: true; data: EstadoCuentaReciboRow[] } | { success: false; error: string }
  > {
    let parsed: EstadoCuentaRecibosDto;
    try {
      parsed = EstadoCuentaRecibosSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getEstadoCuentaRecibos(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al consultar la deuda del contribuyente.',
      };
    }
  }

  // ── Estado de Cuenta (modal): Generar Liquidación ──

  @Post('estado-cuenta/liquidacion')
  async generarLiquidacion(
    @Body() dto: GenerarLiquidacionDJDto,
  ): Promise<{ success: true; data: GenerarLiquidacionDJResult } | { success: false; error: string }> {
    let parsed: GenerarLiquidacionDJDto;
    try {
      parsed = GenerarLiquidacionDJSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.generarLiquidacionDJ(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al generar la liquidación.',
      };
    }
  }

  // ── Estado de Cuenta (modal): Eliminar Acogimiento ─────
  // Legacy Rentascaja/eliminaracog: soft-delete (estado = '2'), gated by
  // access code 01.01.43. Operator comes from the JWT; station is the client IP.

  @Post('estado-cuenta/eliminar-acogimiento')
  async eliminarAcogimiento(
    @Body() dto: EliminarAcogimientoDto,
    @Req() req: Request & { user?: { username?: string } },
  ): Promise<
    { success: true; data: { message: string } } | { success: false; error: string }
  > {
    let parsed: EliminarAcogimientoDto;
    try {
      parsed = EliminarAcogimientoSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const forwarded = req.headers['x-forwarded-for'];
      const forwardedIp = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
        ?.split(',')[0]
        ?.trim();
      const estacion = forwardedIp || req.ip || req.socket?.remoteAddress || '';
      const operador = (req.user?.username || '').toUpperCase();
      const result = await this.service.eliminarAcogimiento({
        idrecibo: parsed.idrecibo,
        operador,
        estacion,
      });
      if (!result.success) {
        return { success: false, error: result.error };
      }
      return { success: true, data: { message: result.message } };
    } catch (error) {
      return {
        success: false,
        error: `Error al intentar eliminar Acogimiento: ${
          error instanceof Error ? error.message : 'Error desconocido'
        }`,
      };
    }
  }

  // ── Estado de Cuenta (modal): Ver Detalle VT (legacy verdetallevt) ─────
  @Get('estado-cuenta/detalle-vt')
  async getDetalleVT(
    @Query() query: unknown,
  ): Promise<DetalleVtResult> {
    let parsed: DetalleVtDto;
    try {
      parsed = DetalleVtSchema.parse(query);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    return this.service.getDetalleVT(parsed);
  }

  // ── Estado de Cuenta (modal): Reporte Liquidación ───────

  @Get('liquidacion/:idliqui/reporte')
  async getLiquidacionReporte(
    @Param('idliqui') idliqui: string,
  ): Promise<
    { success: true; data: LiquidacionReporteData } | { success: false; error: string }
  > {
    if (!idliqui) {
      return { success: false, error: 'Falta el parámetro idliqui.' };
    }
    try {
      const data = await this.service.getLiquidacionReporte(idliqui);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al obtener datos de la liquidación.',
      };
    }
  }

  // ── Ver Pagos ──────────────────────────────────────────

  @Get('ver-pagos/:codigo')
  async getVerPagos(
    @Param('codigo') codigo: string,
  ): Promise<
    { success: true; data: VerPagosData } | { success: false; error: string }
  > {
    if (!codigo) {
      return { success: false, error: 'Falta el parámetro codigo.' };
    }
    try {
      const data = await this.service.getVerPagos(codigo);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al obtener los pagos del contribuyente.',
      };
    }
  }

  // ── Deuda Consolidada ─────────────────────────────────

  @Post('estado-cuenta/deuda-consolidada')
  async getDeudaConsolidado(
    @Body() dto: DeudaConsolidadoDto,
  ): Promise<
    { success: true; data: DeudaConsolidadoData } | { success: false; error: string }
  > {
    let parsed: DeudaConsolidadoDto;
    try {
      parsed = DeudaConsolidadoSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getDeudaConsolidado(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener la deuda consolidada del contribuyente.',
      };
    }
  }

  @Post('estado-cuenta/generar-deuda-concepto')
  async getGenerarDeudaConcepto(
    @Body() dto: GenerarDeudaConceptoDto,
  ): Promise<
    | { success: true; data: GenerarDeudaConcepto[] }
    | { success: false; error: string }
  > {
    let parsed: GenerarDeudaConceptoDto;
    try {
      parsed = GenerarDeudaConceptoSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getGenerarDeudaConcepto(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener los conceptos de generar deuda.',
      };
    }
  }

  @Post('estado-cuenta/generar-deuda-guardar')
  async guardarGenerarDeuda(
    @Body() dto: GenerarDeudaGuardarDto,
  ): Promise<
    | { success: true; data: { idMulta: string | null; estado: GenerarDeudaEstado } }
    | { success: false; error: string }
  > {
    let parsed: GenerarDeudaGuardarDto;
    try {
      parsed = GenerarDeudaGuardarSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.guardarGenerarDeuda(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al guardar la deuda generada.',
      };
    }
  }

  // ─── Fraccionar Deuda ─────────────────────────────────────────────────

  @Post('estado-cuenta/fraccionar/condicion')
  async fraccionarCondicion(
    @Body() dto: CondicionConvenioDto,
  ): Promise<
    | { success: true; data: string }
    | { success: false; error: string }
  > {
    let parsed: CondicionConvenioDto;
    try {
      parsed = CondicionConvenioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.verificarCondicionFraccionamiento(
        parsed.codigo,
        parsed.param,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data ?? '' };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al consultar la condición de fraccionamiento.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/inicial')
  async fraccionarInicial(
    @Body() dto: FraccionarInicialDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getDatosInicialesFraccionar']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: FraccionarInicialDto;
    try {
      parsed = FraccionarInicialSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getDatosInicialesFraccionar(parsed);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener los datos iniciales del fraccionamiento.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/cuotas')
  async fraccionarCuotas(
    @Body() dto: FraccionarCuotasDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['calcularCuotasConvenio']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: FraccionarCuotasDto;
    try {
      parsed = FraccionarCuotasSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.calcularCuotasConvenio(parsed);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al calcular las cuotas.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/simulado')
  async fraccionarSimulado(
    @Body() dto: SimuladoConvenioDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getSimuladoConvenio']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: SimuladoConvenioDto;
    try {
      parsed = SimuladoConvenioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getSimuladoConvenio(parsed);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al generar el simulado del convenio.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/generar-convenio')
  async fraccionarGenerarConvenio(
    @Body() dto: GenerarConvenioDto,
  ): Promise<
    | { success: true; data: { convenio: string } }
    | { success: false; error: string }
  > {
    let parsed: GenerarConvenioDto;
    try {
      parsed = GenerarConvenioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.generarConvenio(parsed);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al generar el convenio.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/convenio-reporte')
  async fraccionarConvenioReporte(
    @Body() dto: ConvenioReporteDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getReporteConvenio']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: ConvenioReporteDto;
    try {
      parsed = ConvenioReporteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getReporteConvenio(
        parsed.codigo,
        parsed.convenio,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener el reporte del convenio.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/listado')
  async fraccionarListado(
    @Body() dto: ListadoFraccDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getListadoFraccionamientos']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: ListadoFraccDto;
    try {
      parsed = ListadoFraccSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getListadoFraccionamientos(parsed.codigo);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al listar los fraccionamientos.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/detalle')
  async fraccionarDetalleConvenio(
    @Body() dto: ConvenioReporteDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getDetalleConvenio']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: ConvenioReporteDto;
    try {
      parsed = ConvenioReporteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getDetalleConvenio(
        parsed.codigo,
        parsed.convenio,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener el detalle del convenio.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/resolucion-genera')
  async fraccionarResolucionGenera(
    @Body() dto: ConvenioReporteDto,
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let parsed: ConvenioReporteDto;
    try {
      parsed = ConvenioReporteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.generarResolucion(
        parsed.codigo,
        parsed.convenio,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, message: r.message };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al generar la resolución.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/resolucion-reporte')
  async fraccionarResolucionReporte(
    @Body() dto: ConvenioReporteDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getDatosResolucion']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: ConvenioReporteDto;
    try {
      parsed = ConvenioReporteSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getDatosResolucion(
        parsed.codigo,
        parsed.convenio,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al obtener los datos de la resolución.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/anular')
  async fraccionarAnularConvenio(
    @Body() dto: AnularConvenioDto,
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let parsed: AnularConvenioDto;
    try {
      parsed = AnularConvenioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.anularConvenio(
        parsed.codigo,
        parsed.convenio,
        parsed.operador,
        parsed.estacion,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, message: r.message };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al anular el convenio.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/anular-sc')
  async fraccionarAnularConvenioSc(
    @Body() dto: AnularConvenioDto,
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    let parsed: AnularConvenioDto;
    try {
      parsed = AnularConvenioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.anularConvenioSc(
        parsed.codigo,
        parsed.convenio,
        parsed.operador,
        parsed.estacion,
      );
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, message: r.message };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al anular el convenio sin cargos.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/reporte-consulta')
  async fraccionarReporteConsulta(
    @Body() dto: ReporteFraccionamientosConsultaDto,
  ): Promise<
    | {
        success: true;
        rows: Array<{
          codigo: string;
          anno: string;
          convenio: string;
          estado: string;
          fecha: string;
          deudaIni: string;
          cuotas: string;
          cuotasCanceladas: string;
          cuotasVencidas: string;
          operador: string;
        }>;
      }
    | { success: false; error: string }
  > {
    let parsed: ReporteFraccionamientosConsultaDto;
    try {
      parsed = ReporteFraccionamientosConsultaSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getReporteFraccionamientos({
        desde: parsed.desde,
        hasta: parsed.hasta,
        operador: parsed.operador,
      });
      if (!r.success || !r.data) {
        return { success: false, error: r.message };
      }
      return { success: true, rows: r.data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al consultar el reporte de tesorería.',
      };
    }
  }

  @Get('estado-cuenta/fraccionar/reporte-filtros')
  async fraccionarReporteFiltros(): Promise<
    | {
        success: true;
        data: {
          desde: string;
          hasta: string;
          usuarios: Array<{ value: string; label: string }>;
        };
      }
    | { success: false; error: string }
  > {
    try {
      const r = await this.service.getReporteFraccionamientosFiltros();
      if (!r.success || !r.data) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al cargar los filtros del reporte.',
      };
    }
  }

  @Post('estado-cuenta/fraccionar/apoderado')
  async fraccionarApoderado(
    @Body() dto: FraccionarApoderadoDto,
  ): Promise<
    | { success: true; data: NonNullable<Awaited<ReturnType<DeclaracionJuradaService['getApoderadoConvenio']>>>['data'] }
    | { success: false; error: string }
  > {
    let parsed: FraccionarApoderadoDto;
    try {
      parsed = FraccionarApoderadoSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((i) => i.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const r = await this.service.getApoderadoConvenio(parsed.codigo);
      if (!r.success) {
        return { success: false, error: r.message };
      }
      return { success: true, data: r.data! };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Error al consultar el apoderado.',
      };
    }
  }

  // ═══ Períodos / Declaración Jurada (sp_rentasmain @buscar=1,2,4) ═══════════

  @Get('periodos')
  async getPeriodos(
    @Query('codigo') codigo: string,
  ): Promise<{ success: true; data: PeriodoAnno[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getPeriodos(codigo ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar períodos.' };
    }
  }

  @Get('periodo-detalle')
  async getPeriodoDetalle(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
  ): Promise<{ success: true; data: PeriodoDetalle } | { success: false; error: string }> {
    try {
      const data = await this.service.getPeriodoDetalle(codigo ?? '', anno ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar detalle del período.' };
    }
  }

  @Get('predios-dj')
  async getPrediosDJ(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
  ): Promise<{ success: true; data: PredioDJItem[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getPrediosDJ(codigo ?? '', anno ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar predios.' };
    }
  }

  @Get('historial-predio')
  async getHistorialPredio(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: { header: { codigo: string; nombre: string; documento: string; direccion: string }; rows: { codigo: string; cod_pred: string; anexo: string; sub_anexo: string; dj_predial: string; anno: string; motivo_declaracion: string; condicion_propiedad: string; tipo_adquisicion: string; fecha: string; porc_propiedad: string; area_terreno: string; registrado: string; fiscalizado: string }[] } } | { success: false; error: string }> {
    try {
      const data = await this.service.getHistorialPredio(codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar historial de predio.' };
    }
  }

  @Get('historial-predio/reporte')
  async getReportePredio(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
    @Query('dj_nro') djNro: string,
  ): Promise<{ success: true; data: Record<string, unknown>[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getReportePredio(codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '', djNro ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar reporte de declaración.' };
    }
  }

  @Get('historial-predio/reporte-sub')
  async getSubreporteDocumentos(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: Record<string, unknown>[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getSubreporteDocumentos(codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar subreporte.' };
    }
  }

  @Get('historial-predio/reporte-caracteristicas')
  async getSubreporteCaracteristicas(
    @Query('codigo') codigo: string, @Query('anno') anno: string,
    @Query('cod_pred') codPred: string, @Query('anexo') anexo: string, @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: Record<string, unknown>[] } | { success: false; error: string }> {
    try { return { success: true, data: await this.service.getSubreporteCaracteristicas(codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '') }; }
    catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Error al cargar subreporte.' }; }
  }

  @Get('historial-predio/reporte-instalaciones')
  async getSubreporteInstalaciones(
    @Query('codigo') codigo: string, @Query('anno') anno: string,
    @Query('cod_pred') codPred: string, @Query('anexo') anexo: string, @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: Record<string, unknown>[] } | { success: false; error: string }> {
    try { return { success: true, data: await this.service.getSubreporteInstalaciones(codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '') }; }
    catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Error al cargar subreporte.' }; }
  }

  // ═══ Hoja de Resumen predial (Rentas.sp_MHRpred) ═══════════

  @Get('hoja-resumen/combos')
  async getHojaResumenCombos(): Promise<{ success: true; data: HojaResumenCombosResult } | { success: false; error: string }> {
    try {
      const data = await this.service.getHojaResumenCombos();
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar combos.' };
    }
  }

  @Get('hoja-resumen/editar')
  async getHojaResumenEditar(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
  ): Promise<{ success: true; data: HojaResumenEditarResult } | { success: false; error: string }> {
    try {
      const data = await this.service.getHojaResumenEditar(codigo ?? '', anno ?? '');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al obtener hoja de resumen.' };
    }
  }

  @Post('hoja-resumen/guardar')
  async guardarHojaResumen(
    @Body() dto: GuardarHojaResumenDto,
  ): Promise<{ success: true; data: GuardarHojaResumenResult } | { success: false; error: string }> {
    let parsed: GuardarHojaResumenDto;
    try {
      parsed = GuardarHojaResumenSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.grabarHojaResumen(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al guardar hoja de resumen.',
      };
    }
  }

  // ═══ Determinación (Impuesto Predial / Arbitrios) ═══════════

  @Post('predio/guardar')
  async guardarPredio(
    @Body() dto: GuardarPredioDto,
  ): Promise<{ success: true; data: GuardarPredioResult } | { success: false; error: string }> {
    let parsed: GuardarPredioDto;
    try {
      parsed = GuardarPredioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException({
          success: false,
          error: error.issues.map((i) => i.message).join(', ') || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({ success: false, error: 'Datos de entrada inválidos.' });
    }
    try {
      const data = await this.service.guardarPredio(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al guardar el predio.',
      };
    }
  }

  @Get('predio/combos')
  async getPredioCombos(
    @Query('anno') anno: string,
  ): Promise<{ success: true; data: PredioCombosResult } | { success: false; error: string }> {
    try {
      const data = await this.service.getPredioCombos(anno ?? '');
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al cargar combos del predio.',
      };
    }
  }

  @Get('predio/data')
  async getPredioData(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: PredioDataResult } | { success: false; error: string }> {
    try {
      const data = await this.service.getPredioData(
        codigo ?? '',
        anno ?? '',
        codPred ?? '',
        anexo ?? '',
        subAnexo ?? '',
      );
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al cargar los datos del predio.',
      };
    }
  }

  // ═══ Predio — post-save grid reload (Primera Inscripción modal) ═══

  @Get('predio/pisos')
  async getPredioPisos(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: PredioPisoGridItem[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getPredioPisos(
        codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '',
      );
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al cargar los pisos del predio.',
      };
    }
  }

  @Get('predio/instalaciones')
  async getPredioInstalaciones(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: PredioInstalGridItem[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getPredioInstalaciones(
        codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '',
      );
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al cargar las instalaciones del predio.',
      };
    }
  }

  @Get('predio/documentos')
  async getPredioDocumentos(
    @Query('codigo') codigo: string,
    @Query('anno') anno: string,
    @Query('cod_pred') codPred: string,
    @Query('anexo') anexo: string,
    @Query('sub_anexo') subAnexo: string,
  ): Promise<{ success: true; data: PredioDocGridItem[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getPredioDocumentos(
        codigo ?? '', anno ?? '', codPred ?? '', anexo ?? '', subAnexo ?? '',
      );
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al cargar los documentos del predio.',
      };
    }
  }

  @Get('predio/valorpiso')
  async getValorPiso(
    @Query('nivel') nivel: string,
    @Query('id_depcla') idDepcla: string,
    @Query('id_depmat') idDepmat: string,
    @Query('id_depcon') idDepcon: string,
    @Query('muros') muros: string,
    @Query('techos') techos: string,
    @Query('pisos') pisos: string,
    @Query('puertas') puertas: string,
    @Query('revestim') revestim: string,
    @Query('banos') banos: string,
    @Query('inst_elect') instElect: string,
    @Query('area_const') areaConst: string,
    @Query('area_comun') areaComun: string,
    @Query('anoc') anoc: string,
    @Query('anno') anno: string,
  ): Promise<{ success: true; data: ValorPisoResult | { incomplete: true } } | { success: false; error: string }> {
    try {
      const data = await this.service.getValorPiso({
        nivel: nivel ?? '', idDepcla: idDepcla ?? '', idDepmat: idDepmat ?? '',
        idDepcon: idDepcon ?? '', muros: muros ?? '', techos: techos ?? '',
        pisos: pisos ?? '', puertas: puertas ?? '', revestim: revestim ?? '',
        banos: banos ?? '', instElect: instElect ?? '', areaConst: areaConst ?? '',
        areaComun: areaComun ?? '', anoc: anoc ?? '', anno: anno ?? '',
      });
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al calcular el valor del piso.',
      };
    }
  }

  @Post('determinacion/impuesto')
  async determinacionImpuesto(
    @Body() dto: DeterminacionIpDto,
  ): Promise<{ success: true; data: DeterminacionResult } | { success: false; error: string }> {
    let parsed: DeterminacionIpDto;
    try {
      parsed = DeterminacionIpSchema.parse(dto);
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: error instanceof ZodError ? error.issues.map((i) => i.message).join(', ') : 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.calcularDeterminacionIp(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al calcular el IP.',
      };
    }
  }

  @Post('determinacion/arbitrios')
  async determinacionArbitrios(
    @Body() dto: DeterminacionArbitriosDto,
  ): Promise<{ success: true; data: DeterminacionResult } | { success: false; error: string }> {
    let parsed: DeterminacionArbitriosDto;
    try {
      parsed = DeterminacionArbitriosSchema.parse(dto);
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: error instanceof ZodError ? error.issues.map((i) => i.message).join(', ') : 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.calcularDeterminacionArbitrios(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al calcular arbitrios.',
      };
    }
  }

  // ═══ Baja de Predio (descargo) — [Rentas].[BajasPredio] ═══════════

  // ── Buscador de Adquirientes (gridBajapred legacy) ──
  // Rentas.sp_Mcontribuyentebaja @busc=6 (total) / @busc=5 (rows).
  // rdCriteriobus: 0=Código, 1=Nombre completo, 2=Razón Social, 3=Documento.

  @Get('buscar-adquirientes')
  async buscarAdquirientes(
    @Query('tipo_busqueda') tipoBusqueda: string,
    @Query('codigo') codigo: string,
    @Query('nombres') nombres: string,
    @Query('paterno') paterno: string,
    @Query('materno') materno: string,
    @Query('razon') razon: string,
    @Query('num_doc') numDoc: string,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ): Promise<PaginatedResponse<AdquirienteGridItem>> {
    const pageNum = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const size = Math.min(100, Math.max(1, parseInt(limit ?? '10', 10) || 10));
    return this.service.buscarAdquirientesGrid({
      tipo_busqueda: tipoBusqueda ?? '',
      codigo: codigo ?? '',
      nombres: nombres ?? '',
      paterno: paterno ?? '',
      materno: materno ?? '',
      razon: razon ?? '',
      num_doc: numDoc ?? '',
      page: pageNum,
      limit: size,
    });
  }

  @Get('combo-motivo-descargo')
  async getMotivoDescargo(): Promise<{ success: true; data: { value: string; label: string }[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getMotivoDescargoCombo();
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar motivos de descargo.' };
    }
  }

  @Get('combo-notaria')
  async getNotaria(): Promise<{ success: true; data: { value: string; label: string }[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getNotariaCombo();
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar notarías.' };
    }
  }

  // ── Ver Baja Predio — frmbajapredio grid (sp_Verbaja @busc=5) ──
  @Get('baja-predio/lista')
  async getBajasPredio(
    @Query('codigo') codigo = '',
  ): Promise<{ success: true; data: unknown[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getBajasPredio(codigo);
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar predios dados de baja.' };
    }
  }

  // ── Historial Baja Predio — cabecera (legacy rentas/historicobajapredio) ──
  @Get('baja-predio/historial-cabecera')
  async getHistorialBajaCabecera(
    @Query('codigo') codigo = '',
    @Query('cod_pred') codPred = '',
    @Query('anno') anno = '',
    @Query('anexo') anexo = '',
    @Query('sub_anexo') subAnexo = '',
    @Query('codhistorial') codhistorial = '',
  ): Promise<{ success: true; data: unknown } | { success: false; error: string }> {
    try {
      const data = await this.service.getHistorialBajaCabecera({
        codigo,
        codPred,
        anno,
        anexo,
        subAnexo,
        codhistorial,
      });
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar la cabecera del historial.' };
    }
  }

  // ── Historial Baja Predio — grids PU / Pisos / Instalaciones ──
  // Legacy: rentas/cargarhistorialpu, cargarhistorialpisos,
  // cargarhistorialinstalaciones. All use [Rentas].[BajasPredio]
  // @buscar=5/6/7 with @codhistorial.
  @Get('baja-predio/historial-pu')
  async getHistorialPu(
    @Query('codhistorial') codhistorial = '',
  ): Promise<{ success: true; data: unknown[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getHistorialPu(codhistorial);
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar el historial PU.' };
    }
  }

  @Get('baja-predio/historial-pisos')
  async getHistorialPisos(
    @Query('codhistorial') codhistorial = '',
  ): Promise<{ success: true; data: unknown[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getHistorialPisos(codhistorial);
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar el historial de pisos.' };
    }
  }

  @Get('baja-predio/historial-instalaciones')
  async getHistorialInstalaciones(
    @Query('codhistorial') codhistorial = '',
  ): Promise<{ success: true; data: unknown[] } | { success: false; error: string }> {
    try {
      const data = await this.service.getHistorialInstalaciones(codhistorial);
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar el historial de instalaciones.' };
    }
  }

  // ── Historial Baja Predio — Restaurar (legacy rentas/restaurarregistro) ──
  @Post('baja-predio/restaurar')
  async restaurarBajaPredio(
    @Body() dto: RestaurarBajaDto,
  ): Promise<{ success: true; data: { mensaje: string } } | { success: false; error: string }> {
    let parsed: RestaurarBajaDto;
    try {
      parsed = RestaurarBajaSchema.parse(dto);
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: error instanceof ZodError ? error.issues.map((i) => i.message).join(', ') : 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.restaurarBajaPredio({
        codBaja: parsed.cod_baja,
        anno: parsed.anno,
        codPred: parsed.cod_pred,
        anexo: parsed.anexo,
        subAnexo: parsed.sub_anexo,
        codigo: parsed.codigo,
        annoBaja: parsed.annobaja,
        usuarioRestaura: parsed.usuariorestaura,
        pcRestaura: parsed.pcrestaura,
      });
      if (!data.success) return { success: false, error: data.mensaje };
      return { success: true, data: { mensaje: data.mensaje } };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al restaurar el registro.' };
    }
  }

  // ── Reporte Descargo de Baja de Predio (legacy rptdescargo) ──
  @Get('baja-predio/reporte-descargo')
  async getReporteDescargo(
    @Query('codigo') codigo = '',
    @Query('anno') anno = '',
    @Query('cod_pred') codPred = '',
    @Query('anexo') anexo = '',
    @Query('sub_anexo') subAnexo = '',
    @Query('dj_predial') djPredial = '',
  ): Promise<{ success: true; data: unknown } | { success: false; error: string }> {
    try {
      const data = await this.service.getReporteDescargo(codigo, anno, codPred, anexo, subAnexo, djPredial);
      if (!data) return { success: false, error: 'No se encontraron datos del descargo.' };
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al cargar el reporte de descargo.' };
    }
  }

  @Post('baja-predio')
  async bajaPredio(
    @Body() dto: BajaPredioDto,
  ): Promise<{ success: true; data: { success: boolean; mensaje: string } } | { success: false; error: string }> {
    let parsed: BajaPredioDto;
    try {
      parsed = BajaPredioSchema.parse(dto);
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: error instanceof ZodError ? error.issues.map((i) => i.message).join(', ') : 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.bajaPredio(parsed);
      if (!data.success) return { success: false, error: data.mensaje };
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Error al registrar la baja del predio.' };
    }
  }

  // ═══ Rústico (autovalúo del terreno) — Rentas.sp_MPRpred @buscar 1..8 ═══════════

  @Get('predio/rustico/grid')
  async getRusticoGrid(
    @Query() query: unknown,
  ): Promise<
    { success: true; data: RusticoGridRow[] } | { success: false; error: string }
  > {
    let parsed: RusticoPredioDto;
    try {
      parsed = RusticoPredioSchema.parse(query);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getRusticoGrid(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al consultar los terrenos rústicos.',
      };
    }
  }

  @Post('predio/rustico/crear')
  async crearRustico(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { ok: true } } | { success: false; error: string }> {
    let parsed: RusticoPredioDto;
    try {
      parsed = RusticoPredioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      await this.service.crearRustico(parsed);
      return { success: true, data: { ok: true } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al crear el terreno rústico.',
      };
    }
  }

  @Get('predio/rustico/modificar')
  async getRusticoModificar(
    @Query() query: unknown,
  ): Promise<
    { success: true; data: RusticoModificarData } | { success: false; error: string }
  > {
    let parsed: RusticoModificarQueryDto;
    try {
      parsed = RusticoModificarQuerySchema.parse(query);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getRusticoModificar(parsed.idpr);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al cargar el terreno rústico.',
      };
    }
  }

  @Post('predio/rustico/grabar')
  async grabarRustico(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { mensaje: string } } | { success: false; error: string }> {
    let parsed: RusticoGrabarDto;
    try {
      parsed = RusticoGrabarSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const mensaje = await this.service.grabarRustico(parsed);
      return { success: true, data: { mensaje } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al grabar el terreno rústico.',
      };
    }
  }

  @Post('predio/rustico/eliminar')
  async eliminarRustico(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { ok: true } } | { success: false; error: string }> {
    let parsed: RusticoIdxDto;
    try {
      parsed = RusticoIdxSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      await this.service.eliminarRustico(parsed.idx);
      return { success: true, data: { ok: true } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al eliminar el terreno rústico.',
      };
    }
  }

  @Post('predio/rustico/arancel')
  async getRusticoArancel(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { arancel: string } } | { success: false; error: string }> {
    let parsed: RusticoArancelDto;
    try {
      parsed = RusticoArancelSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const arancel = await this.service.getRusticoArancel(parsed);
      return { success: true, data: { arancel } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al consultar el arancel del terreno rústico.',
      };
    }
  }

  // ═══ Inquilino (determinación inquilino del predio) — Rentas.sp_MInquilino @buscar 1..5 ══

  @Get('predio/inquilino/grid')
  async getInquilinoGrid(
    @Query() query: unknown,
  ): Promise<
    { success: true; data: InquilinoGridRow[] } | { success: false; error: string }
  > {
    let parsed: InquilinoPredioDto;
    try {
      parsed = InquilinoPredioSchema.parse(query);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getInquilinoGrid(parsed);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al consultar los inquilinos.',
      };
    }
  }

  @Post('predio/inquilino/crear')
  async crearInquilino(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { ok: true } } | { success: false; error: string }> {
    let parsed: InquilinoPredioDto;
    try {
      parsed = InquilinoPredioSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      await this.service.crearInquilino(parsed);
      return { success: true, data: { ok: true } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al crear el inquilino.',
      };
    }
  }

  @Get('predio/inquilino/modificar')
  async getInquilinoModificar(
    @Query() query: unknown,
  ): Promise<
    { success: true; data: InquilinoActual } | { success: false; error: string }
  > {
    let parsed: InquilinoModificarQueryDto;
    try {
      parsed = InquilinoModificarQuerySchema.parse(query);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      const data = await this.service.getInquilinoModificar(parsed.idpr);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al cargar el inquilino.',
      };
    }
  }

  @Post('predio/inquilino/grabar')
  async grabarInquilino(
    @Body() dto: unknown,
    @Req() req: Request & { user?: { username?: string } },
  ): Promise<{ success: true; data: { mensaje: string } } | { success: false; error: string }> {
    let parsed: InquilinoGrabarDto;
    try {
      parsed = InquilinoGrabarSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      // Legacy grabarinquilinoAction: operador del JWT (mayúsculas) y
      // estación = IP del request, igual que eliminar-acogimiento.
      const forwarded = req.headers['x-forwarded-for'];
      const forwardedIp = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
        ?.split(',')[0]
        ?.trim();
      const estacion = forwardedIp || req.ip || req.socket?.remoteAddress || '';
      const operador = (req.user?.username || '').toUpperCase();
      const mensaje = await this.service.grabarInquilino({ ...parsed, operador, estacion });
      return { success: true, data: { mensaje } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al grabar el inquilino.',
      };
    }
  }

  @Post('predio/inquilino/eliminar')
  async eliminarInquilino(
    @Body() dto: unknown,
  ): Promise<{ success: true; data: { ok: true } } | { success: false; error: string }> {
    let parsed: InquilinoIdxDto;
    try {
      parsed = InquilinoIdxSchema.parse(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((issue) => issue.message).join(', ');
        throw new BadRequestException({
          success: false,
          error: messages || 'Datos de entrada inválidos.',
        });
      }
      throw new BadRequestException({
        success: false,
        error: 'Datos de entrada inválidos.',
      });
    }
    try {
      await this.service.eliminarInquilino(parsed.idx);
      return { success: true, data: { ok: true } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error
          ? error.message
          : 'Error al eliminar el inquilino.',
      };
    }
  }
}