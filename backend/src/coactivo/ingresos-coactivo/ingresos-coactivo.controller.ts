import {
  Controller,
  Post,
  Body,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ZodError } from 'zod';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { IngresosCoactivoService } from './ingresos-coactivo.service';
import {
  SearchIngresosCoactivoSchema,
  SearchIngresosCoactivoDto,
  SearchIngresosCoactivoParsed,
} from './dto/search-ingresos-coactivo.dto';
import { IngresosCoactivoResponse } from './dto/ingresos-coactivo.types';

@Controller('coactivo/ingresos-coactivo')
@UseGuards(JwtAuthGuard)
export class IngresosCoactivoController {
  constructor(
    private readonly ingresosCoactivoService: IngresosCoactivoService,
  ) {}

  @Post('search')
  async search(
    @Body() dto: SearchIngresosCoactivoDto,
  ): Promise<{ success: true } & IngresosCoactivoResponse> {
    let parsed: SearchIngresosCoactivoParsed;
    try {
      parsed = SearchIngresosCoactivoSchema.parse(dto);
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

    const result = await this.ingresosCoactivoService.search(parsed);
    return {
      success: true,
      ...result,
    };
  }
}
