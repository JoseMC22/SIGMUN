import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SearchIngresosCoactivoParsed } from './dto/search-ingresos-coactivo.dto';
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

  /** Columnas candidatas a ser el importe principal, en orden de prioridad. */
  private static readonly MONEY_PRIORITY = [
    'total',
    'importe',
    'monto',
    'deuda',
    'insoluto',
    'valor',
    'costo',
    'interes',
    'reajuste',
    'multa',
    'costas',
    'emision',
  ];

  constructor(private readonly db: DatabaseService) {}

  /**
   * Encuentra la primera columna cuyo nombre coincide con una clave monetaria
   * (prioridad: total > importe > monto > ...). Devuelve null si no hay.
   */
  private findMoneyKey(rows: IngresosCoactivoRow[]): string | null {
    if (rows.length === 0) return null;
    const keys = Object.keys(rows[0]);
    for (const candidate of IngresosCoactivoService.MONEY_PRIORITY) {
      const found = keys.find((k) => k.toLowerCase().includes(candidate));
      if (found) return found;
    }
    return null;
  }

  /** Suma la columna monetaria principal sobre todas las filas del reporte. */
  private sumarImporte(rows: IngresosCoactivoRow[]): number | null {
    const moneyKey = this.findMoneyKey(rows);
    if (!moneyKey) return null;
    return rows.reduce((acc, row) => {
      const raw = String(row[moneyKey] ?? '').replace(/[^0-9.\-]/g, '');
      const n = Number(raw);
      return acc + (Number.isFinite(n) ? n : 0);
    }, 0);
  }

  async search(
    dto: SearchIngresosCoactivoParsed,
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

      const allRows = result.recordset ?? [];
      const total = allRows.length;
      const totalImporte = this.sumarImporte(allRows);

      // Paginación en memoria (el SP no recibe filtros de página).
      const page = dto.page;
      const pageSize = dto.pageSize;
      const start = (page - 1) * pageSize;
      const data = allRows.slice(start, start + pageSize);
      const totalPages = total > 0 ? Math.ceil(total / pageSize) : 0;

      return { data, total, totalImporte, page, pageSize, totalPages };
    } catch (error) {
      this.logger.error('Error al consultar ingresos de coactivo', error);
      throw error;
    }
  }
}
