import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MultasAdministrativasService } from './multas-administrativas.service';
import { SearchMultasAdministrativasSchema } from './dto/search-multas-administrativas.dto';
import {
  CodigoContribuyenteSchema,
  DetalleInfraccionSchema,
  DetalleMultaAdminSchema,
  EliminarMultaAdminSchema,
  GrabarMultaAdminSchema,
  ListMultasAdminSchema,
  TiposInfraccionSchema,
  UitSchema,
} from './dto/multas-admin.dto';

function parse<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
    throw new BadRequestException(detail);
  }
  return result.data as z.infer<S>;
}

@Controller([
  'cobranza/multas-administrativas',
  'cobranza/multas-administrativas_in',
])
@UseGuards(JwtAuthGuard)
export class MultasAdministrativasController {
  constructor(private readonly service: MultasAdministrativasService) {}

  @Post('search')
  @HttpCode(HttpStatus.OK)
  search(@Body() body: unknown) {
    return this.service.search(parse(SearchMultasAdministrativasSchema, body));
  }

  @Post('contribuyente')
  @HttpCode(HttpStatus.OK)
  async contribuyente(@Body() body: unknown) {
    const dto = parse(CodigoContribuyenteSchema, body);
    const data = await this.service.getContribuyente(dto);
    if (!data) {
      return { success: false, error: 'Contribuyente no encontrado' };
    }
    return { success: true, data };
  }

  @Post('multas')
  @HttpCode(HttpStatus.OK)
  multas(@Body() body: unknown) {
    return this.service.listarMultas(parse(ListMultasAdminSchema, body));
  }

  @Post('multa')
  @HttpCode(HttpStatus.OK)
  async multa(@Body() body: unknown) {
    const dto = parse(DetalleMultaAdminSchema, body);
    const data = await this.service.getDetalleMulta(dto);
    if (!data) {
      return { success: false, error: 'Multa no encontrada' };
    }
    return { success: true, data };
  }

  @Post('combos')
  @HttpCode(HttpStatus.OK)
  combos() {
    return this.service.getCombos();
  }

  @Post('tipos-infraccion')
  @HttpCode(HttpStatus.OK)
  tiposInfraccion(@Body() body: unknown) {
    return this.service.getTiposInfraccion(parse(TiposInfraccionSchema, body));
  }

  @Post('detalle-infraccion')
  @HttpCode(HttpStatus.OK)
  detalleInfraccion(@Body() body: unknown) {
    return this.service.getDetalleInfraccion(
      parse(DetalleInfraccionSchema, body),
    );
  }

  @Post('uit')
  @HttpCode(HttpStatus.OK)
  async uit(@Body() body: unknown) {
    const data = await this.service.getUit(parse(UitSchema, body));
    return { success: true, data };
  }

  @Post('grabar')
  @HttpCode(HttpStatus.OK)
  grabar(@Body() body: unknown) {
    return this.service.grabar(parse(GrabarMultaAdminSchema, body));
  }

  @Post('eliminar')
  @HttpCode(HttpStatus.OK)
  eliminar(@Body() body: unknown) {
    return this.service.eliminar(parse(EliminarMultaAdminSchema, body));
  }
}
