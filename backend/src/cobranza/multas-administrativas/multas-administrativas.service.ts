import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { readSpTotal } from '../../common/utils/sp-result';
import { SearchMultasAdministrativasDto } from './dto/search-multas-administrativas.dto';
import {
  CodigoContribuyenteDto,
  DetalleInfraccionDto,
  DetalleMultaAdminDto,
  EliminarMultaAdminDto,
  GrabarMultaAdminDto,
  ListMultasAdminDto,
  TiposInfraccionDto,
  UitDto,
} from './dto/multas-admin.dto';
import {
  ListMultasAdminResult,
  MultaAdminComboOption,
  MultaAdminCombos,
  MultaAdminContribuyente,
  MultaAdminDetalle,
  MultaAdminRow,
  MultaAdminWriteResult,
  MultasAdministrativasRow,
  SearchMultasAdministrativasResult,
  SpMultaAdminRow,
} from './multas-administrativas.types';

const SP_MULTA_ADMIN = '[Rentas].[sp_Mcontribuyente_MultasAdmin]';
const SP_CONTRIBUYENTE = '[Rentas].[sp_Mcontribuyente]';
const SP_MULTAS_ADMIN = '[Rentas].[sp_multasadmin]';
const SP_TIPO_INFRACCION = '[dbo].[stpMultas_Qry_Tipo_Infracciones]';
const SP_DETALLE_INFRACCION = '[dbo].[stpMultas_Qry_Detalle_Tipo_Infracciones]';
const SP_UIT = '[Rentas].[sp_uit]';

const ESTADOS_MULTA_ADMIN_SQL =
  'SELECT CAST(codigo_estado AS varchar(4)) AS codigo, descripcion ' +
  'FROM ma_e_estado_multa WHERE codigo_tributo = 2 ORDER BY codigo_estado';

function firstValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

const str = (value: unknown): string => {
  const v = firstValue(value);
  if (v === null || v === undefined) return '';
  if (
    typeof v === 'string' ||
    typeof v === 'number' ||
    typeof v === 'boolean'
  ) {
    return String(v).trim();
  }
  return '';
};

const num = (value: unknown): number => {
  const v = Number(firstValue(value) ?? 0);
  return Number.isFinite(v) ? v : 0;
};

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

  // ── Mantenimiento de multas administrativas (legacy Multasadmin) ──

  async getContribuyente(
    dto: CodigoContribuyenteDto,
  ): Promise<MultaAdminContribuyente | null> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_CONTRIBUYENTE,
      { busc: 4, codigo: dto.codigo },
    );
    const row = result.recordset?.[0];
    if (!row) return null;

    return {
      codigo: str(row.codigo),
      numDoc: str(row.num_doc),
      nombre: [str(row.nombres), str(row.paterno), str(row.materno)]
        .filter(Boolean)
        .join(' '),
      idTipocontri: str(row.id_tipocontri),
    };
  }

  async listarMultas(dto: ListMultasAdminDto): Promise<ListMultasAdminResult> {
    try {
      const countResult = await this.db.executeProcedure<
        Record<string, number>
      >(SP_MULTAS_ADMIN, { busc: 2, codigo: dto.codigo });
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

      // El branch msselec del SP tiene los limites comentados: devuelve todas
      // las multas del contribuyente, asi que la pagina se recorta aqui.
      const rowsResult = await this.db.executeProcedure<
        Record<string, unknown>
      >(SP_MULTAS_ADMIN, { busc: 1, codigo: dto.codigo });

      const allRows = (rowsResult.recordset ?? []).map((row) =>
        this.mapMultaRow(row),
      );
      const start = (dto.page - 1) * dto.pageSize;
      const data = allRows.slice(start, start + dto.pageSize);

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
        `[MultasAdministrativas] listarMultas error: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        success: false,
        data: [],
        total: 0,
        page: dto.page,
        pageSize: dto.pageSize,
        totalPages: 0,
        error: 'Error al consultar las multas del contribuyente',
      };
    }
  }

  async getDetalleMulta(
    dto: DetalleMultaAdminDto,
  ): Promise<MultaAdminDetalle | null> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_MULTAS_ADMIN,
      { busc: 5, numero_multa: dto.numeroMulta, codigo: dto.codigo },
    );
    const row = result.recordset?.[0];
    if (!row) return null;

    return {
      codigo: str(row.codigo),
      preimpreso: str(row.preimpreso),
      annoMulta: str(row.anno_multa),
      numeroMulta: str(row.numero_multa),
      fechaMulta: str(row.fecha_multa),
      annoArea: str(row.anno_area),
      codigoArea: str(row.codigo_area),
      tipoInfraccion: str(row.tipo_infraccion),
      codigoInfraccion: str(row.codigo_infraccion),
      codigoAdicional: str(row.codigo_adicional),
      montoMulta: num(row.monto_multa),
      antecedente: str(row.antecedente),
      numeroNotificacion: str(row.numero_notificacion),
      estado: str(row.estado),
      numeroRecibo: str(row.numero_recibo),
      cantidad: num(row.cantidad),
      codigoAutoridadMunicipal: str(row.codigo_autoridad_municipal),
      base: num(row.base),
      factor: num(row.factor),
      fechaNotificacion: str(row.fecha_notificacion),
      glosa: str(row.glosa),
      eResolucion: str(row.e_resolucion),
      fechaNotificacionResolucion: str(row.fecha_notificacion2),
      nResolucion: str(row.n_resolucion),
      glosaNotificacion: str(row.glosanotificacion),
      vehiculo: str(row.t_vehiculo),
    };
  }

  async getCombos(): Promise<MultaAdminCombos> {
    const [autoridades, areas, estados] = await Promise.all([
      this.getAutoridades(),
      this.getAreas(),
      this.getEstados(),
    ]);
    return { autoridades, estados, areas };
  }

  async getTiposInfraccion(
    dto: TiposInfraccionDto,
  ): Promise<MultaAdminComboOption[]> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_TIPO_INFRACCION,
      { anno_area: dto.annoArea, codigo_area: dto.codigoArea },
    );
    return (result.recordset ?? []).map((row) => ({
      value: str(row.codigo),
      label: str(row.descripcion),
    }));
  }

  async getDetalleInfraccion(
    dto: DetalleInfraccionDto,
  ): Promise<MultaAdminComboOption[]> {
    // Legacy selecttipoAction: el valor del combo Tipo llega como `area:tipo`
    // (ej. 02SAL:1) y se envia @codigo_area / @tipo_infraccion por separado.
    const hasArea = dto.tipoInfraccion.includes(':');
    const [areaFromValue, tipoPart] = hasArea
      ? dto.tipoInfraccion.split(':')
      : [undefined, dto.tipoInfraccion];
    const codigoArea = areaFromValue || dto.codigoArea;
    const tipoInfraccion = Number(tipoPart);
    if (!Number.isInteger(tipoInfraccion) || tipoInfraccion < 0) {
      return [];
    }
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_DETALLE_INFRACCION,
      {
        anno_area: dto.annoArea,
        codigo_area: codigoArea,
        tipo_infraccion: tipoInfraccion,
        id_tipocontri: dto.idTipocontri,
      },
    );
    return (result.recordset ?? []).map((row) => ({
      value: str(row.codigo),
      label: str(row.descripcion),
    }));
  }

  async getUit(dto: UitDto): Promise<number> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_UIT,
      { busc: 4, anno: dto.anno },
    );
    const row = result.recordset?.[0];
    return row ? num(row.valor_uit) : 0;
  }

  async grabar(dto: GrabarMultaAdminDto): Promise<MultaAdminWriteResult> {
    try {
      const isEdit = dto.numeroMulta.length > 0;
      const parts = dto.codigoInfraccion.split(':');
      const [codigoAreaBase] = dto.codigoArea.split('*');
      const annoMulta = dto.fechaMulta.slice(0, 4);

      const codigoArea = dto.esGuardiania
        ? '10TRP'
        : codigoAreaBase || parts[0] || '';
      const tipoInfraccion = dto.esGuardiania ? '2' : (parts[1] ?? '');
      const codigoInfraccion = dto.esGuardiania ? '956' : (parts[2] ?? '');
      const codigoAdicional = dto.esGuardiania ? '10' : (parts[3] ?? '');

      const params: Record<string, unknown> = {
        busc: isEdit ? 4 : 3,
        codigo: dto.codigo,
        codigo_autoridad_municipal: dto.codigoAutoridadMunicipal,
        fecha_multa: dto.fechaMulta,
        anno_multa: annoMulta,
        numero_multa: isEdit ? dto.numeroMulta : '',
        antecedente: dto.antecedente,
        preimpreso: dto.preimpreso,
        anno_area: Number(dto.annoArea) || 0,
        codigo_area: codigoArea,
        tipo_infraccion: tipoInfraccion,
        codigo_infraccion: codigoInfraccion,
        codigo_adicional: codigoAdicional,
        cantidad: String(dto.esGuardiania ? 1 : dto.cantidad),
        base: String(dto.esGuardiania ? dto.diasInternado : dto.base),
        factor: dto.esGuardiania ? dto.valorDia : dto.factor,
        monto_multa: dto.esGuardiania ? dto.montoInternamiento : dto.montoTotal,
        estado: dto.estado,
        fecha_notificacion: dto.fechaNotificacion,
        glosa: dto.glosa,
        e_resolucion: dto.presentaResolucion ? '1' : '',
        fech_notificacion2: dto.presentaResolucion ? dto.fechaResolucion : '',
        n_resolucion: dto.presentaResolucion ? dto.nResolucion : '',
        glosa_notificacion: dto.presentaResolucion ? dto.glosaNotificacion : '',
      };

      if (isEdit) {
        params.usuario_id_mod = dto.operador;
        params.ip_mod = dto.estacion;
      } else {
        params.operador = dto.operador;
        params.estacion = dto.estacion;
      }
      if (dto.esGuardiania) {
        params.t_vehiculo = dto.vehiculo;
      }

      await this.db.executeProcedure(SP_MULTAS_ADMIN, params);
      return {
        success: true,
        message: 'Verifique si los datos fueron guardados correctamente!!!!',
      };
    } catch (error) {
      this.logger.error(
        `[MultasAdministrativas] grabar error: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        success: false,
        error: 'Error al grabar la multa administrativa',
      };
    }
  }

  async eliminar(dto: EliminarMultaAdminDto): Promise<MultaAdminWriteResult> {
    try {
      await this.db.executeProcedure(SP_MULTAS_ADMIN, {
        busc: 6,
        numero_multa: dto.numeroMulta,
        codigo: dto.codigo,
      });
      return { success: true, message: 'se elimino correctamente' };
    } catch (error) {
      this.logger.error(
        `[MultasAdministrativas] eliminar error: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        success: false,
        error: 'Error al eliminar la multa administrativa',
      };
    }
  }

  // ── Helpers ────────────────────────────────────────────

  private async getAutoridades(): Promise<MultaAdminComboOption[]> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_MULTAS_ADMIN,
      { busc: 7 },
    );
    return (result.recordset ?? []).map((row) => {
      // El SP devuelve la descripcion con columna sin nombre junto a
      // codigo_autoridad; se toma la otra clave sea cual sea.
      const otherKeys = Object.keys(row).filter(
        (key) => key !== 'codigo_autoridad',
      );
      const rawDesc = otherKeys.length > 0 ? row[otherKeys[0]] : '';
      return {
        value: str(row.codigo_autoridad),
        label: str(rawDesc),
      };
    });
  }

  private async getAreas(): Promise<MultaAdminComboOption[]> {
    const result = await this.db.executeProcedure<Record<string, unknown>>(
      SP_MULTAS_ADMIN,
      { busc: 8 },
    );
    return (result.recordset ?? []).map((row) => ({
      value: str(row.codigo),
      label: str(row.descripcion),
    }));
  }

  private async getEstados(): Promise<MultaAdminComboOption[]> {
    const result = await this.db.query<Record<string, unknown>>(
      ESTADOS_MULTA_ADMIN_SQL,
    );
    return (result.recordset ?? []).map((row) => ({
      value: str(row.codigo),
      label: str(row.descripcion),
    }));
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

  private mapMultaRow(row: Record<string, unknown>): MultaAdminRow {
    return {
      numeroMulta: str(row.numero_multa),
      preimpreso: str(row.preimpreso),
      annoMulta: str(row.anno_multa),
      fechaMulta: str(row.fecha_multa),
      infraccion: str(row.infraccion),
      montoMulta: num(row.monto_multa),
      estado: str(row.estado),
      descripcionEstado: str(row.descripcion_estado),
      cantidad: num(row.cantidad),
      base: num(row.base),
      fechaNotificacion: str(row.fecha_notificacion),
      eResolucion: str(row.e_resolucion),
      autoridad: str(row.descripcion_autoridad),
    };
  }
}
