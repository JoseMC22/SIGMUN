import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { readSpTotal } from '../../common/utils/sp-result';
import { SearchMultasAdministrativasDto } from './dto/search-multas-administrativas.dto';
import {
  MultasAdministrativasRow,
  SearchMultasAdministrativasResult,
  SpMultaAdminRow,
} from './multas-administrativas.types';

const SP_MULTA_ADMIN = '[Rentas].[sp_Mcontribuyente_MultasAdmin]';

const str = (value: string | number | null | undefined): string =>
  value === null || value === undefined ? '' : String(value).trim();

@Injectable()
export class MultasAdministrativasService {
  private readonly logger = new Logger(MultasAdministrativasService.name);

  constructor(private readonly db: DatabaseService) {}

  async search(
    dto: SearchMultasAdministrativasDto,
  ): Promise<SearchMultasAdministrativasResult> {
    // El SP concatena estos filtros internamente; aqui solo viajan como
    // parametros y con los limites ya validados por Zod.
    const baseParams = {
      codigo: dto.Codigo,
      nombres: dto.Nombres,
      paterno: dto.Paterno,
      materno: dto.Materno,
      razon: dto.Razon,
      num_doc: dto.NumDoc,
      tipo_busqueda: dto.TipoBusqueda,
    };

    try {
      const countResult = await this.db.executeProcedure<
        Record<string, number>
      >(SP_MULTA_ADMIN, { ...baseParams, busc: 6 });
      const total = readSpTotal(countResult);

      if (total === 0) {
        return {
          success: true,
          data: [],
          total: 0,
          page: dto.page,
          pageSize: dto.pageSize,
          totalPages: 0,
        };
      }

      const inicio = (dto.page - 1) * dto.pageSize + 1;
      const final = dto.page * dto.pageSize;

      const rowsResult = await this.db.executeProcedure<SpMultaAdminRow>(
        SP_MULTA_ADMIN,
        { ...baseParams, busc: 5, inicio, final },
      );

      const data = (rowsResult.recordset ?? []).map((row) => this.mapRow(row));

      return {
        success: true,
        data,
        total,
        page: dto.page,
        pageSize: dto.pageSize,
        totalPages: Math.ceil(total / dto.pageSize),
      };
    } catch (error) {
      this.logger.error(
        `[MultasAdministrativas] search error: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        success: false,
        data: [],
        total: 0,
        page: dto.page,
        pageSize: dto.pageSize,
        totalPages: 0,
        error: 'Error al consultar las multas administrativas',
      };
    }
  }

  private mapRow(row: SpMultaAdminRow): MultasAdministrativasRow {
    return {
      codigo: str(row.codigo),
      tipoContribuyente: str(row.tipo_detalle),
      documento: str(row.documento),
      numDoc: str(row.num_doc),
      nombres: str(row.nombres),
      paterno: str(row.paterno),
      materno: str(row.materno),
      predios: str(row.cabtidad),
      multaAdmin: str(row.multa),
    };
  }
}
