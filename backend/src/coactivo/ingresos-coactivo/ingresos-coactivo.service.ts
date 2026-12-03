import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SearchIngresosCoactivoDto } from './dto/search-ingresos-coactivo.dto';
import {
  IngresosCoactivoResponse,
  IngresosCoactivoRow,
} from './dto/ingresos-coactivo.types';

/** `exec COACTIVO.SP_MCOSTAS @msquery = 14, @desde, @hasta` (spec S2). */
const SP_MCOSTAS = 'COACTIVO.SP_MCOSTAS';
const MSQUERY_INGRESOS = 14;

@Injectable()
export class IngresosCoactivoService {
  private readonly logger = new Logger(IngresosCoactivoService.name);

  constructor(private readonly db: DatabaseService) {}

  async search(
    dto: SearchIngresosCoactivoDto,
  ): Promise<IngresosCoactivoResponse> {
    try {
      // El SP espera las fechas exactamente en DD/MM/YYYY, tal como las envía
      // el usuario (ejemplo del spec: @desde = '05/01/2026').
      this.logger.debug(
        `Consultando ingresos de coactivo: @msquery=${MSQUERY_INGRESOS}, @desde=${dto.desde}, @hasta=${dto.hasta}`,
      );

      const result = await this.db.executeProcedure<IngresosCoactivoRow>(
        SP_MCOSTAS,
        {
          msquery: MSQUERY_INGRESOS,
          desde: dto.desde,
          hasta: dto.hasta,
        },
      );

      const data = result.recordset ?? [];

      return { data, total: data.length };
    } catch (error) {
      this.logger.error('Error al consultar ingresos de coactivo', error);
      throw error;
    }
  }
}
