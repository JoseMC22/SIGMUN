import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import * as mssql from 'mssql';
import { DatabaseService } from '../../database/database.service';
import { toIsoDateParam } from '../../common/utils/date-utils';
import {
  NuevaInfraccionDto,
  GenerarGravamenDto,
  GenerarNoAdeudoDto,
  ImprimirRecordPendienteDto,
  FraccionarPapeletaDto,
  VerFraccionamientoDto,
  ImportarExcelDto,
  CargarDetalleInfraccionDto,
  BuscarResolucionSancionDto,
  GrabarResolucionSancionDto,
  BuscarCambioEstadoDto,
  GrabarCambioEstadoDto,
  GenerarLiquidacionDto,
  RecordPendienteData,
  RecordPendienteRow,
  FraccionamientoRow,
  ImportarResult,
  ConsultaPropietarioDto,
  ConsultaConductorDto,
  ConsultaPlacaDto,
  ConsultaPoliciaDto,
  ConsultaLugarDto,
  BuscarEnvioCoactivoDto,
  GrabarEnvioCoactivoDto,
  ConsultaInfraccionesDto,
  InfraccionMultaRow,
  PropietarioRow,
  ConductorRow,
  PlacaRow,
  PoliciaRow,
  LugarRow,
  SearchPagedResult,
  ReporteEstadoCuentaDto,
  ReporteCertificadoNoAdeudoDto,
  ReporteGravamenDto,
  ReporteResolucionSancionDto,
} from './dto/acciones-infraccion.dto';

@Injectable()
export class AccionesInfraccionService {
  private readonly logger = new Logger(AccionesInfraccionService.name);

  constructor(private readonly db: DatabaseService) { }

  /**
   * Registra una nueva infracción.
   * Legacy: Papeleta01Controller::grabarpapeletaAction
   * Step 1: papeleta.estado_papeleta @msquery=2 → obtener días de plazo
   * Step 2: papeleta.estado_papeleta @msquery=3 → calcular fecha vencimiento
   * Step 3: papeleta.ingreso_papeleta @msquery=1 (nuevo) o 2 (modificar)
   */
  /**
   * Normalizes any date input (ISO string, JS Date, DD/MM/YYYY, YYYY-MM-DD)
   * to an 8-character string YYYYMMDD for SQL Server datetime compatibility.
   */
  private formatYYYYMMDD(dateVal: unknown): string {
    if (!dateVal) return '';

    // Si viene como Date object desde mssql (ej. 2026-08-28 00:00:00 UTC), usar métodos UTC
    if (dateVal instanceof Date && !isNaN(dateVal.getTime())) {
      const y = dateVal.getUTCFullYear();
      const m = String(dateVal.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dateVal.getUTCDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }

    const str = String(dateVal).trim();
    if (!str) return '';

    // Extraer solo la parte de la fecha (YYYY-MM-DD o DD/MM/YYYY) descartando hora/UTC
    const cleanStr = str.split('T')[0].split(' ')[0].trim();

    const slashParts = cleanStr.split('/');
    if (slashParts.length === 3) {
      let [d, m, y] = slashParts;
      if (d.length === 4) [y, m, d] = [d, m, y];
      return `${y.trim()}${m.trim().padStart(2, '0')}${d.trim().padStart(2, '0')}`;
    }

    const dashParts = cleanStr.split('-');
    if (dashParts.length === 3) {
      let [y, m, d] = dashParts;
      if (y.length !== 4 && d.length === 4) [y, m, d] = [d, m, y];
      return `${y.trim()}${m.trim().padStart(2, '0')}${d.trim().padStart(2, '0')}`;
    }

    return cleanStr.replace(/\D/g, '').slice(0, 8);
  }

  private readonly lookupCountCache = new Map<string, { total: number; expiresAt: number }>();

  private async getLookupCount(
    cacheKey: string,
    page: number,
    fetchCount: () => Promise<number>,
  ): Promise<number> {
    if (page > 1) {
      const cached = this.lookupCountCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.total;
      }
    }
    const total = await fetchCount();
    this.lookupCountCache.set(cacheKey, { total, expiresAt: Date.now() + 60_000 });
    return total;
  }

  private toSqlDate(dateVal: unknown): Date | null {
    const yyyymmdd = this.formatYYYYMMDD(dateVal);
    if (yyyymmdd.length === 8) {
      const y = parseInt(yyyymmdd.slice(0, 4), 10);
      const m = parseInt(yyyymmdd.slice(4, 6), 10) - 1;
      const d = parseInt(yyyymmdd.slice(6, 8), 10);
      return new Date(Date.UTC(y, m, d, 12, 0, 0));
    }
    return null;
  }

  private formatInputDate(dateVal: unknown): string {
    const yyyymmdd = this.formatYYYYMMDD(dateVal);
    if (yyyymmdd.length === 8) {
      return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
    }
    return '';
  }

  async nuevaInfraccion(dto: NuevaInfraccionDto, usuario?: string): Promise<{ success: boolean; message: string }> {
    try {
      const NumCorr = '01';
      const estado = '1';
      const query = dto.operacion === 0 ? 1 : 2;
      const fechaSql = this.toSqlDate(dto.fechaAplicacion);
      const userFinal = (usuario && usuario.trim() !== '') ? usuario.trim() : (dto.responsable || 'JMOZO');

      const t0 = Date.now();
      const papeletaId = String(dto.papeleta ?? '').trim();
      // Step 1 + Detalle previo (si es edición) en paralelo
      const [diasResult, detailRes] = await Promise.all([
        this.db.executeProcedure('papeleta.estado_papeleta', {
          msquery: '2',
          fecapli: fechaSql,
        }),
        dto.operacion === 1 && papeletaId
          ? this.cargarDetalleInfraccion({ ninfrac: papeletaId }).catch((errDet) => {
              this.logger.warn('Error obteniendo detalle previo para auditoría:', errDet);
              return null;
            })
          : Promise.resolve(null),
      ]);
      this.logger.log(`[nuevaInfraccion] Step 1 (estado_papeleta 2 + detalle): ${Date.now() - t0}ms`);
      const adquiDias = diasResult.recordset?.[0] ? Object.values(diasResult.recordset[0])[0] : 0;
      const prevRecord: any = detailRes?.success && detailRes.data ? detailRes.data : null;

      // Step 2: Calcular fecha vencimiento
      const t1 = Date.now();
      const fechaResult = await this.db.executeProcedure(
        'papeleta.estado_papeleta',
        { msquery: '3', fecapli: fechaSql, Adquidias: adquiDias },
      );
      this.logger.log(`[nuevaInfraccion] Step 2 (estado_papeleta 3): ${Date.now() - t1}ms`);
      const fecVenciRaw = fechaResult.recordset?.[0] ? Object.values(fechaResult.recordset[0])[0] : fechaSql;
      const fecVenciSql = this.toSqlDate(fecVenciRaw);

      // Step 3: Grabar infracción
      const placaClean = (dto.placa ?? '').trim().replace(/\s+/g, '');
      const numPapelRaw = (dto.numeroPapel ?? '').trim();
      const numPapelPadded = /^\d+$/.test(numPapelRaw) ? numPapelRaw.padStart(6, '0') : numPapelRaw;

      const params: Record<string, unknown> = {
        msquery: query,
        xcodplac: placaClean,
        xtxtseriepapel: (dto.seriePapel ?? '').trim(),
        xtxtnumeropapel: numPapelPadded,
        txttalopapel: (dto.taloPapel ?? '').trim(),
        xtxtoficio: (dto.oficio ?? '').trim(),
        xtxtfecapli: fechaSql,
        xtxthormin: (dto.horaMin ?? '').trim(),
        xtxtfecvenci: fecVenciSql,
        xtxtcodinfr: (dto.codigoInfraccion ?? '').trim(),
        xtxtimporte: dto.importe,
        xtxtdetalleinfra: (dto.detalleInfraccion ?? '').trim(),
        xtxtdosaje: (dto.dosaje ?? '').trim(),
        xtxtgrado: (dto.grado ?? '').trim(),
        xchkretener: dto.retener,
        xidlugar: (dto.idLugar ?? '').trim(),
        xtxtlugar: (dto.lugar ?? '').trim(),
        xtxtreferencia: (dto.referencia ?? '').trim(),
        xtxtcodigoprop: (dto.codigoPropietario ?? '').trim(),
        xchkpresento: dto.presento,
        xtnomprop: (dto.nombrePropietario ?? '').replace(/[\t\r\n]+/g, ' ').trim(),
        xtxttpro: (dto.tipoProp ?? '').trim(),
        xtxtdireccprop: (dto.direccionProp ?? '').trim(),
        xtxtcodigocond: (dto.codigoConductor ?? '').trim(),
        xtxtnomcond: (dto.nombreConductor ?? '').replace(/[\t\r\n]+/g, ' ').trim(),
        xtxtlcond: (dto.licenciaConductor ?? '').trim(),
        xtxtdirecccond: (dto.direccionConductor ?? '').trim(),
        xtxtidplaca: (dto.idPlaca ?? '').trim(),
        xtxtcipauto: (dto.cipAuto ?? '').trim(),
        xtxtdetalle: (dto.detalle ?? '').trim(),
        xnumcorr: NumCorr,
        xidusuario: userFinal,
        xestacion: 'NIMAGEN01',
        xfech_ingreso: (() => { const n = new Date(); return `${n.getFullYear()}${String(n.getMonth() + 1).padStart(2, '0')}${String(n.getDate()).padStart(2, '0')}`; })(),
        xestado: estado,
        txtnumeroinfraccion: (dto.papeleta ?? '').trim(),
        responsable: userFinal,
      };

      // Parámetros opcionales para M.40A/B/C
      if (
        dto.codigoInfraccion === 'M.40A' ||
        dto.codigoInfraccion === 'M.40B' ||
        dto.codigoInfraccion === 'M.40C'
      ) {
        params.xnroinfrac = dto.meses ?? '';
        params.xresolucion = dto.resolucion ?? '';
        params.xobservaresolucion = dto.observaResolucion ?? '';
        params.xfecharesolucion = dto.fechaResolucion ?? '';
      }

      // prevRecord ya se obtuvo en paralelo en Step 1

      // Regla de negocio: en edición, solo permitir si está PENDIENTE (estado='1') y no tiene liquidación generada hoy
      if (dto.operacion === 1 && papeletaId) {
        const pIntGuard = parseInt(papeletaId, 10);
        if (!Number.isNaN(pIntGuard) && pIntGuard > 0) {
          const [estadoRes, liqHoyRes] = await Promise.all([
            this.db.query<{ estado: string }>(
              `SELECT TOP 1 LTRIM(RTRIM(ISNULL(estado, ''))) AS estado
               FROM papeleta.tramctas WITH (NOLOCK)
               WHERE indice = @indice`,
              { indice: pIntGuard },
            ),
            this.db.query<{ total: number }>(
              `SELECT TOP 1 1 AS total
               FROM Caja.tbl_dliquidacion dl WITH (NOLOCK)
               INNER JOIN Caja.tbl_Liquidacion l WITH (NOLOCK) ON dl.idliquidacion = l.idliquidacion
               INNER JOIN Caja.MRecibos mr WITH (NOLOCK) ON dl.idrecibo = mr.idrecibo
               INNER JOIN Papeleta.tramctas t WITH (NOLOCK)
                 ON mr.num_docu = CAST(LTRIM(RTRIM(t.numapap)) + '-' + LTRIM(RTRIM(t.talonario)) + '-' + LTRIM(RTRIM(t.numnpap)) AS VARCHAR(50))
               WHERE t.indice = @indice
                 AND CAST(l.fregistro AS DATE) = CAST(GETDATE() AS DATE)`,
              { indice: pIntGuard },
            ),
          ]);

          const estadoActual = String(estadoRes.recordset?.[0]?.estado ?? '');
          if (estadoActual !== '1') {
            return {
              success: false,
              message: 'Solo se puede editar una infracción en estado PENDIENTE.',
            };
          }
          if ((liqHoyRes.recordset?.length ?? 0) > 0) {
            return {
              success: false,
              message: 'No se puede editar la papeleta porque ya tiene una liquidación generada el día de hoy.',
            };
          }
        }
      }

      const t3 = Date.now();
      const result = await this.db.executeProcedure(
        'papeleta.ingreso_papeleta',
        params,
        undefined,
        120000,
      );
      this.logger.log(`[nuevaInfraccion] Step 4 (ingreso_papeleta ${query}): ${Date.now() - t3}ms`);
      const row = result.recordset?.[0];
      const vals = row ? Object.values(row) : [];
      const code = String(vals[0] ?? '');
      const mensaje = String(vals[1] ?? (vals[0] ? String(vals[0]) : 'Registrado'));

      if (code === 'XXX' || mensaje.includes('No tiene Acceso')) {
        this.logger.warn(`Infracción no grabada por SP: ${mensaje}`);
        return { success: false, message: mensaje };
      }

      // Grabar auditoría de cambios si es edición (operacion === 1)
      if (dto.operacion === 1 && papeletaId) {
        const cambios: string[] = [];
        if (prevRecord) {
          const oldDosaje = String(prevRecord.dosaje ?? '').trim();
          const newDosaje = String(dto.dosaje ?? '').trim();
          if (oldDosaje !== newDosaje) {
            cambios.push(`Dosaje: ${oldDosaje || '0'} → ${newDosaje}`);
          }
          const oldInfr = String(prevRecord.codigoInfraccion ?? '').trim();
          const newInfr = String(dto.codigoInfraccion ?? '').trim();
          if (oldInfr !== newInfr && newInfr !== '') {
            cambios.push(`Infracción: ${oldInfr} → ${newInfr}`);
          }
          const oldPlaca = String(prevRecord.numeroPlaca ?? prevRecord.placa ?? '').trim();
          const newPlaca = String(dto.placa ?? '').trim();
          if (oldPlaca !== newPlaca && newPlaca !== '') {
            cambios.push(`Placa: ${oldPlaca} → ${newPlaca}`);
          }
          const oldGrado = String(prevRecord.grado ?? '').trim();
          const newGrado = String(dto.grado ?? '').trim();
          if (oldGrado !== newGrado) {
            cambios.push(`Grado: ${oldGrado || '0'} → ${newGrado}`);
          }
          const oldObs = String(prevRecord.detalle ?? prevRecord.detalleInfraccion ?? '').trim();
          const newObs = String(dto.detalle ?? dto.detalleInfraccion ?? '').trim();
          if (oldObs !== newObs && newObs !== '') {
            cambios.push(`Observaciones: ${oldObs || 'Sin obs'} → ${newObs}`);
          }
        }

        if (cambios.length === 0) {
          cambios.push(`Modificación general de papeleta`);
        }

        try {
          const pInt = parseInt(papeletaId, 10);
          await this.db.query(
            `INSERT INTO papeleta.notificacion (indice, numero, fecha, obs, usuario, ws, fechaingr, idestado)
             VALUES (@papeletaVal, 'MODIF', GETDATE(), @obs, @usuario, @ws, GETDATE(), ISNULL(@idestado, '01'))`,
            {
              papeletaVal: isNaN(pInt) ? papeletaId : pInt,
              idestado: String(prevRecord?.idEstado ?? prevRecord?.estadoAnterior ?? '01'),
              usuario: userFinal,
              ws: 'NIMAGEN01',
              obs: cambios.join(' ; '),
            },
          );
          this.logger.log(`Auditoría registrada exitosamente para papeleta ${papeletaId}: ${cambios.join(' ; ')}`);
        } catch (errAudit) {
          this.logger.error('No se pudo registrar en auditoría:', errAudit);
        }
      }

      this.logger.log(`Infracción grabada exitosamente: ${dto.placa} - ${dto.codigoInfraccion} por ${userFinal}`);
      return { success: true, message: mensaje };
    } catch (error) {
      this.logger.error('Error al grabar infracción:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al registrar la infracción.',
      };
    }
  }

  /**
   * Genera gravamen no registrado.
   * Legacy: Papeleta01Controller::generargravamenAction
   * SP: papeleta.sp_Imprime_Certificadogravamen (@buscar=1, @ninfrac, @numingr, @operador)
   */
  async generarGravamen(dto: GenerarGravamenDto): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadogravamen',
        {
          buscar: 1,
          ninfrac: parseInt(dto.ninfrac, 10),
          numingr: dto.numingr,
          operador: dto.operador,
        },
      );

      const data = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';

      this.logger.log(`Gravamen generado para infracción ${dto.ninfrac}, resultado: ${data}`);
      if (data.trim().toUpperCase() === 'TRUE') {
        return { success: true, data: 'TRUE', message: 'TRUE' };
      } else {
        return {
          success: false,
          data,
          message: 'El N° de Recibo ingresado no corresponde a un pago de Gravamen registrado en el sistema (tipo 25.01). Verifique el número de recibo.',
        };
      }
    } catch (error) {
      this.logger.error('Error al generar gravamen:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al generar el gravamen.',
      };
    }
  }

  /**
   * Genera certificado de no adeudo.
   * Legacy: Papeleta01Controller::generarnoadeudoAction
   * SP: papeleta.sp_Imprime_Certificadonoadeudo (@buscar=1, @ninfrac, @numingr, @operador)
   */
  async generarNoAdeudo(dto: GenerarNoAdeudoDto): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const ninfracInt = parseInt(dto.ninfrac, 10) || 0;
      const numingr = dto.numingr ?? '';
      const operador = dto.operador ?? '';

      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadonoadeudo',
        {
          buscar: 1,
          ninfrac: ninfracInt,
          numingr,
          operador,
        },
      );

      const data = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';

      this.logger.log(`Certificado no adeudo para infracción ${dto.ninfrac}, resultado: ${data}`);
      if (data.trim().toUpperCase() === 'TRUE') {
        return { success: true, data: 'TRUE', message: 'TRUE' };
      } else {
        return {
          success: false,
          data,
          message: 'El N° de Recibo ingresado no corresponde a un pago de Certificado de No Adeudo registrado en el sistema. Verifique el número de recibo.',
        };
      }
    } catch (error) {
      this.logger.error('Error al generar certificado de no adeudo:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al generar certificado de no adeudo.',
      };
    }
  }

  /**
   * Consulta gravamen sin placa registrada (botón del toolbar).
   * Legacy: Papeleta01Controller::consultargravamensinplacaAction
   * SP: papeleta.sp_Imprime_Certificadogravamensinplaca (@buscar=3, @codplaca)
   */
  async gravamenSinPlaca(codplaca: string): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadogravamensinplaca',
        {
          buscar: 3,
          codplaca,
        },
      );

      const data = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';

      this.logger.log(`Gravamen sin placa consultado para placa: ${codplaca}`);
      return { success: true, data, message: data || 'Gravamen sin placa generado exitosamente.' };
    } catch (error) {
      this.logger.error('Error al generar gravamen sin placa:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al generar el gravamen sin placa.',
      };
    }
  }

  /**
   * Genera el registro de gravamen sin placa (botón Imprimir/+Gravamen del modal).
   * Legacy: Papeleta01Controller::generargravamensinplacaAction
   * SP: papeleta.sp_Imprime_Certificadogravamensinplaca (@buscar=1, @codplaca, @numingr, @operador)
   */
  async generarGravamenSinPlaca(dto: { codplaca: string; numingr: string; operador: string }): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadogravamensinplaca',
        {
          buscar: 1,
          codplaca: dto.codplaca,
          numingr: dto.numingr,
          operador: dto.operador,
        },
      );

      const resText = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';

      if (resText.trim() === 'TRUE') {
        return { success: true, data: resText, message: 'TRUE' };
      } else {
        return { success: false, message: resText || 'Error al validar recibo o generar gravamen.' };
      }
    } catch (error) {
      this.logger.error('Error al generar gravamen sin placa (buscar=1):', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al procesar la solicitud.',
      };
    }
  }

  /**
   * Obtiene datos del record pendiente para impresión.
   * Legacy: Papeleta01Controller::reportedepapeletaAction
   * SP: papeleta.sp_Imprime_EstCta_record (@buscar=0, @placa, @conductor, @dni, @estado)
   */
  async imprimirRecordPendiente(
    dto: ImprimirRecordPendienteDto,
  ): Promise<{ success: boolean; data?: RecordPendienteData; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_EstCta_record',
        {
          buscar: 0,
          placa: dto.placa,
          conductor: dto.conductor,
          dni: dto.dni,
          estado: dto.estado,
        },
      );

      const rows = result.recordset;
      if (!rows || rows.length === 0) {
        return { success: false, message: 'No se encontró record pendiente para esta infracción.' };
      }

      let totalDescuento = 0;
      let importeTotal = 0;

      const dataRows: RecordPendienteRow[] = rows.map((row: any) => {
        const papeleta = String(row.numnpap ?? row.num_docu ?? row.papeleta ?? row[0] ?? '').trim();
        const placa = String(row.cod_pred ?? row.placa ?? row[1] ?? '').trim();
        const infraccion = String(row.codinfr ?? row.infraccion ?? row[2] ?? '').trim();
        const fecha = String(row.fecapli ?? row.fecha ?? row[3] ?? '').trim();
        const infractor = String(row.nomcond ?? row.infractor ?? row[11] ?? '').trim();
        const propietario = String(row.nompropie ?? row.propietario ?? row[5] ?? '').trim();
        const codigo = String(row.codigocond ?? row.codigo ?? row[17] ?? '').trim();

        const valor = Number(row.imp_insol ?? row.valor ?? row[6] ?? 0);
        const descuento = Number(row.dscto ?? row.descuento ?? row[15] ?? 0);
        // imp_reaj en el SP equivale a la Deuda final con Descuento aplicado (18.70)
        const total = Number(row.imp_reaj ?? row.total ?? row[8] ?? (valor - descuento));

        totalDescuento += descuento;
        importeTotal += total;

        return {
          papeleta,
          placa,
          infraccion,
          fecha,
          infractor,
          propietario,
          valor,
          descuento,
          total,
          codigo,
        };
      });

      const data: RecordPendienteData = {
        rows: dataRows,
        totalDescuento,
        totalCostas: 0,
        importeTotal,
      };

      this.logger.log(`Record pendiente obtenido para placa ${dto.placa}`);
      return { success: true, data, message: 'Record pendiente obtenido.' };
    } catch (error) {
      this.logger.error('Error al obtener record pendiente:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener el record pendiente.',
      };
    }
  }

  /**
   * Fracciona una papeleta en cuotas.
   * Legacy flow:
   *   1. [Rentas].[CondicionConvenio] @busc=1, @codigo, @param → verificar condiciones
   *   2. Rentas.CuotasConvenio → calcular cuotas
   *   3. Rentas.GeneraConveniopape → grabar convenio
   */
  async fraccionarPapeleta(
    dto: FraccionarPapeletaDto,
  ): Promise<{ success: boolean; message: string }> {
    try {
      this.logger.log(`Solicitud de fraccionarPapeleta recibida: ${JSON.stringify(dto)}`);
      // Construir XML <row ... /> tal como en FraccionarpapeController.php generaconvenioAction
      const escapeXmlAttr = (val: unknown): string =>
        String(val ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&apos;');

      let dxml = '';
      if (dto.varxml) {
        try {
          const rowsData = JSON.parse(dto.varxml);
          if (Array.isArray(rowsData)) {
            for (const item of rowsData) {
              dxml += '<row ';
              for (const [k, v] of Object.entries(item)) {
                const safeKey = k.replace(/[^a-zA-Z0-9_:-]/g, '');
                if (safeKey) {
                  dxml += `${safeKey}="${escapeXmlAttr(v)}" `;
                }
              }
              dxml += '/>';
            }
          } else {
            dxml = dto.varxml;
          }
        } catch {
          dxml = dto.varxml;
        }
      }

      const result = await this.db.executeProcedure(
        'Rentas.GeneraConveniopape',
        {
          codigo: dto.codigo,
          cuotas: dto.cuotas,
          operador: dto.codResp ?? 'ADMIN',
          estacion: 'ESTACION',
          total_deuda: dto.totalDeuda,
          total_inici: dto.totalInicial,
          // Normalize to YYYYMMDD: raw DTO dates reach smalldatetime params
          // and dirty formats (Date strings, DD/MM/YYYY) crash the SP.
          fec_gen: toIsoDateParam(dto.fechaGeneracion, (raw) =>
            this.logger.warn(`generarConvenioPapeleta: invalid fec_gen ("${raw}") → ''`),
          ),
          fec_cuo: toIsoDateParam(dto.fechaCuota, (raw) =>
            this.logger.warn(`generarConvenioPapeleta: invalid fec_cuo ("${raw}") → ''`),
          ),
          condicion_id: dto.condicionId ?? 0,
          varxml: dxml,
          CodResp: dto.codResp ?? dto.codigo,
          TipoDeuda: dto.tipoDeuda ?? 'PIT',
          CodPropVeh: dto.codPropVeh ?? '',
        },
      );

      const firstRow = result.recordset?.[0] as any;
      const resultado = firstRow ? String(firstRow.nro ?? Object.values(firstRow)[0] ?? '').trim() : '';

      // El SP Rentas.GeneraConveniopape devuelve un recordset con { nro: 'PIT-Ord-2026-XXXX' } si fue exitoso
      const isError = !resultado || resultado.toLowerCase().includes('error') || resultado.toLowerCase().includes('null');
      const success = !isError;

      this.logger.log(`Fraccionamiento grabado: código ${dto.codigo}, ${dto.cuotas} cuotas -> nro: ${resultado}`);
      return {
        success,
        message: success
          ? `Fraccionamiento registrado exitosamente: ${resultado}`
          : `Error al fraccionar la papeleta. (${resultado || 'La papeleta ya se encuentra fraccionada o no cuenta con recibo válido'})`,
      };
    } catch (error) {
      this.logger.error('Error al fraccionar papeleta:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al fraccionar la papeleta.',
      };
    }
  }

  /**
   * Calcula cuotas de fraccionamiento.
   * SP: Rentas.CuotasConvenio
   */
  async calcularCuotas(
    cuotas: number,
    totalDeuda: number,
    totalInicial: number,
    fecGen: string,
    fecCuo: string,
  ): Promise<{ success: boolean; data?: FraccionamientoRow[]; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'Rentas.CuotasConvenio',
        {
          cuotas,
          total_deuda: totalDeuda,
          total_inici: totalInicial,
          // Normalize to YYYYMMDD: raw inputs reach smalldatetime params
          // and dirty formats (Date strings, DD/MM/YYYY) crash the SP.
          fec_gen: toIsoDateParam(fecGen, (raw) =>
            this.logger.warn(`calcularCuotas: invalid fec_gen ("${raw}") → ''`),
          ),
          fec_cuo: toIsoDateParam(fecCuo, (raw) =>
            this.logger.warn(`calcularCuotas: invalid fec_cuo ("${raw}") → ''`),
          ),
        },
      );

      const rows: FraccionamientoRow[] = (result.recordset ?? []).map((row: any) => {
        const isArr = Array.isArray(row);
        const getVal = (idx: number, key: string) => {
          if (isArr) return row[idx];
          if (row[key] !== undefined) return row[key];
          const keys = Object.keys(row);
          if (keys[idx] !== undefined) return row[keys[idx]];
          return '';
        };

        return {
          cuota: String(getVal(0, 'cuota') ?? ''),
          anno: String(getVal(1, 'anno') ?? ''),
          totalDeuda: String(getVal(2, 'total_deuda') ?? ''),
          cuotaIni: String(getVal(3, 'cuota_ini') ?? ''),
          saldoDeuda: String(getVal(4, 'saldo_deuda') ?? ''),
          montoCuota: String(getVal(5, 'monto_cuota') ?? ''),
          intereses: String(getVal(6, 'intereses') ?? ''),
          cuotaTotal: String(getVal(7, 'cuota_total') ?? ''),
          totalFrac: String(getVal(8, 'total_frac') ?? ''),
          cuotas: String(getVal(9, 'cuotas') ?? ''),
          fecGen: String(getVal(10, 'fec_gen') ?? ''),
        };
      });

      return { success: true, data: rows, message: 'Cuotas calculadas.' };
    } catch (error) {
      this.logger.error('Error al calcular cuotas:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al calcular cuotas.',
      };
    }
  }

  /**
   * Verifica condiciones de fraccionamiento para un contribuyente.
   * SP: [Rentas].[CondicionConvenio] @busc=1, @codigo, @param
   */
  async verificarCondicionFraccionamiento(
    codigo: string,
    param: string,
  ): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        '[Rentas].[CondicionConvenio]',
        { busc: 1, codigo, param },
      );

      const data = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';
      return { success: true, data, message: 'Condición verificada.' };
    } catch (error) {
      this.logger.error('Error al verificar condición fraccionamiento:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al verificar condición.',
      };
    }
  }

  /**
   * Obtiene la lista de fraccionamientos de un contribuyente.
   * Legacy: FraccionarController::consultafraccAction
   * SP: [Rentas].[ImprimeConvenio] (@buscar=4, @codigo)
   */
  async verFraccionamiento(
    dto: VerFraccionamientoDto,
  ): Promise<{ success: boolean; data?: any; message: string }> {
    try {
      // 1. Obtener datos del contribuyente
      const contriRes = await this.db.executeProcedure(
        'Rentas.sp_rentasmain',
        { buscar: 3, codigo: dto.codigo },
      );
      const contriRow = contriRes.recordset?.[0];
      const nombre = contriRow ? String(Object.values(contriRow)[1] ?? '') : '';

      // 2. Obtener historial de fraccionamientos del contribuyente
      const result = await this.db.executeProcedure(
        '[Rentas].[ImprimeConvenio]',
        { buscar: 4, codigo: dto.codigo },
      );

      const rows = (result.recordset ?? []).map((row: any) => {
        const isArr = Array.isArray(row);
        const getVal = (idx: number, key: string) => {
          if (isArr) return row[idx];
          if (row[key] !== undefined) return row[key];
          const keys = Object.keys(row);
          if (keys[idx] !== undefined) return row[keys[idx]];
          return '';
        };

        return {
          convenio: String(getVal(5, 'convenio') ?? ''),
          anio: String(getVal(4, 'anno') ?? ''),
          cuotas: Number(getVal(11, 'cuotas')) || 0,
          monto: Number(getVal(7, 'monto')) || 0,
          estado: String(getVal(16, 'estado') ?? ''),
          usuario: String(getVal(19, 'usuario') ?? ''),
          fecha: String(getVal(21, 'fecha') ?? ''),
        };
      });

      this.logger.log(`Fraccionamientos consultados para código ${dto.codigo}: ${rows.length} encontrado(s)`);
      return {
        success: true,
        data: {
          codigo: dto.codigo,
          nombre,
          rows,
        },
        message: 'Fraccionamientos obtenidos.',
      };
    } catch (error) {
      this.logger.error('Error al obtener fraccionamiento:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener el fraccionamiento.',
      };
    }
  }

  async generarResolucionFraccionamiento(
    codigo: string,
    convenio: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.db.executeProcedure('[Rentas].[ImprimeConvenio]', {
        buscar: 7,
        codigo,
        convenio,
      });
      return { success: true, message: 'Resolución generada correctamente.' };
    } catch (error) {
      this.logger.error('Error al generar resolución de fraccionamiento:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al generar resolución.',
      };
    }
  }

  async anularConvenio(
    codigo: string,
    convenio: string,
    operador: string,
    estacion: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.db.executeProcedure('[Rentas].[Anularconvenio]', {
        codigo,
        convenio,
        operador: operador.toUpperCase(),
        estacion: estacion.toUpperCase(),
      });
      return { success: true, message: 'Convenio anulado correctamente.' };
    } catch (error) {
      this.logger.error('Error al anular convenio:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al anular convenio.',
      };
    }
  }

  async anularConvenioSc(
    codigo: string,
    convenio: string,
    operador: string,
    estacion: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.db.executeProcedure('[Rentas].[Anularconveniosc]', {
        codigo,
        convenio,
        operador: operador.toUpperCase(),
        estacion: estacion.toUpperCase(),
      });
      return { success: true, message: 'Convenio S/C anulado correctamente.' };
    } catch (error) {
      this.logger.error('Error al anular convenio S/C:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al anular convenio S/C.',
      };
    }
  }

  async reporteTesoreriaFraccionamiento(
    desde: string,
    hasta: string,
    operador: string,
  ): Promise<{ success: boolean; data?: any[]; message: string }> {
    try {
      const res = await this.db.executeProcedure('[Rentas].[ImprimeConvenio]', {
        buscar: 8,
        fech_inicio: desde,
        fech_fin: hasta,
        operador,
      });
      return { success: true, data: res.recordset ?? [], message: 'OK' };
    } catch (error) {
      this.logger.error('Error en reporte tesorería fraccionamiento:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al consultar reporte de tesorería.',
      };
    }
  }

  /**
   * Obtiene los datos del convenio para la ventana "Detalle de Fraccionamiento" (Resolución/Anulación)
   * Legacy: FraccionarController::resolfraccAction (@buscar=5) y resolcuotasAction (@buscar=6)
   */
  async resolucionFraccionamiento(
    codigo: string,
    convenio: string,
  ): Promise<{ success: boolean; data?: any; message: string }> {
    try {
      // 1. Datos generales de la resolución/convenio (@buscar=5)
      const resGeneral = await this.db.executeProcedure('[Rentas].[ImprimeConvenio]', {
        buscar: 5,
        codigo,
        convenio,
      });

      const rowG = resGeneral.recordset?.[0] ?? {};
      const getValG = (idx: number, key: string) => {
        if (Array.isArray(rowG)) return rowG[idx];
        if (rowG[key] !== undefined) return rowG[key];
        const keys = Object.keys(rowG);
        if (keys[idx] !== undefined) return rowG[keys[idx]];
        return '';
      };

      const montoTotalFracc = Number(getValG(3, 'txtFracc')) || Number(getValG(3, 'total_fracc')) || Number(Object.values(rowG)[3]) || 0;
      const cuotaInicial = Number(getValG(7, 'txtInicial')) || Number(getValG(7, 'cuota_ini')) || Number(Object.values(rowG)[7]) || 0;
      const numCuotas = Number(getValG(6, 'txtNumero')) || Number(getValG(6, 'num_cuotas')) || Number(Object.values(rowG)[6]) || 0;
      const estadoConvenioDesc = String(getValG(9, 'lblEstadoConvenio')) || String(getValG(9, 'estado_desc')) || String(Object.values(rowG)[9] ?? 'En Solicitud');
      const estadoConvenioCode = String(getValG(14, 'hdEstadoConvenio')) || String(Object.values(rowG)[14] ?? '1');
      const nroRecibo = String(getValG(13, 'hdNroRecibo')) || String(Object.values(rowG)[13] ?? '');
      const fechaConvenio = String(getValG(12, 'txtFecha')) || String(getValG(12, 'fec_gen')) || String(Object.values(rowG)[12] ?? new Date().toLocaleDateString('es-PE'));

      const porcentajeInicial = montoTotalFracc > 0 ? (cuotaInicial * 100) / montoTotalFracc : 30;
      const saldo = montoTotalFracc - cuotaInicial;

      // 2. Detalle de cuotas (@buscar=6)
      const resCuotas = await this.db.executeProcedure('[Rentas].[ImprimeConvenio]', {
        buscar: 6,
        codigo,
        convenio,
      });

      const cuotas = (resCuotas.recordset ?? []).map((row: any) => {
        const isArr = Array.isArray(row);
        const getVal = (idx: number, key: string) => {
          if (isArr) return row[idx];
          if (row[key] !== undefined) return row[key];
          const keys = Object.keys(row);
          if (keys[idx] !== undefined) return row[keys[idx]];
          return '';
        };

        const impInsol = Number(getVal(1, 'imp_insol')) || 0;
        const reaj = Number(getVal(2, 'reaj')) || 0;

        return {
          periodo: String(getVal(0, 'periodo') ?? ''),
          impInsol,
          reaj,
          fechaVencimiento: String(getVal(3, 'fecha_v') ?? ''),
          nroRecibo: String(getVal(4, 'nro_recibo') ?? ''),
          total: impInsol + reaj,
        };
      });

      return {
        success: true,
        data: {
          codigo,
          convenio,
          fechaConvenio,
          montoTotalFracc,
          cuotaInicial,
          porcentajeInicial,
          saldo,
          numCuotas,
          estadoConvenio: estadoConvenioDesc,
          estadoConvenioCode,
          nroRecibo,
          cuotas,
        },
        message: 'Detalle de resolución obtenido.',
      };
    } catch (error) {
      this.logger.error('Error al obtener resolución de fraccionamiento:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener resolución.',
      };
    }
  }

  /**
   * Retorna los registros ya cargados en la tabla temporal de importación.
   * Legacy: Papeleta01Controller::gridxlsAction
   * SP: papeleta.sp_importarxls @buscar=2
   */
  async gridImportarExcel(): Promise<{ success: boolean; data?: Record<string, unknown>[]; message: string }> {
    try {
      const result = await this.db.executeProcedure('papeleta.sp_importarxls', { buscar: 2 });
      const rows: Record<string, unknown>[] = (result.recordset ?? []) as Record<string, unknown>[];
      return { success: true, data: rows, message: `${rows.length} registro(s) encontrado(s).` };
    } catch (error) {
      this.logger.error('Error al obtener grid importación Excel:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener registros de importación.',
      };
    }
  }

  /**
   * Importa registros desde archivo de texto (CSV) a la BD.
   * Legacy: Papeleta01Controller::xlsgrabarAction
   * SP: papeleta.sp_importarxls
   *   @buscar=1: init (registrar archivo)
   *   @buscar=3: insertar cada fila
   */
  async importarExcel(dto: ImportarExcelDto): Promise<{ success: boolean; data?: ImportarResult; message: string }> {
    const resultados: ImportarResult = {
      exitosos: 0,
      fallidos: 0,
      mensajes: [],
    };

    try {
      // Step 1: Inicializar importación (@buscar=1)
      const initResult = await this.db.executeProcedure(
        'papeleta.sp_importarxls',
        {
          buscar: 1,
          xls_original: 'importacion_api.txt',
          xls_type: 'text/plain',
          estado: 1,
          operador: 'API',
          estacion: 'SIGMUN-API',
        },
      );
      const nombreArchivo = initResult.recordset?.[0] ? String(Object.values(initResult.recordset[0])[1] ?? '') : '';

      // Step 2: Insertar cada fila (@buscar=3)
      for (const [idx, reg] of dto.registros.entries()) {
        try {
          await this.db.executeProcedure(
            'papeleta.sp_importarxls',
            {
              buscar: 3,
              id: reg.id ?? '',
              licencia: reg.licencia ?? '',
              conductor: reg.conductor ?? '',
              doc: reg.doc ?? '',
              domicilio: reg.domicilio ?? '',
              fecha: reg.fecha ?? '',
              papeleta: reg.papeleta ?? '',
              infracc: (reg.infracc ?? '').replace('-', '.'),
              placa: (reg.placa ?? '').replace('-', ''),
              marca: reg.marca ?? '',
              oficio: reg.oficio ?? '',
              estado: 1,
              operador: 'API',
              estacion: 'SIGMUN-API',
            },
          );
          resultados.exitosos++;
        } catch (err) {
          resultados.fallidos++;
          resultados.mensajes.push(
            `Fila ${idx + 1}: ${err instanceof Error ? err.message : 'Error desconocido'}`,
          );
        }
      }

      this.logger.log(
        `Importación completada: ${resultados.exitosos}/${dto.registros.length} insertados`,
      );

      return {
        success: true,
        data: resultados,
        message: `Importación completada: ${resultados.exitosos} exitosos, ${resultados.fallidos} fallidos.`,
      };
    } catch (error) {
      this.logger.error('Error general en importación Excel:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error durante la importación.',
      };
    }
  }

  /**
   * Carga el detalle completo de una infracción (solo lectura o editable).
   * Legacy: Papeleta01Controller::detpapeletaAction / ingpapeletaAction
   * SP: papeleta.consulta_infrac (@msquery=1, @infra)
   */
  async cargarDetalleInfraccion(
    dto: CargarDetalleInfraccionDto,
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.consulta_infrac',
        { msquery: '1', infra: dto.ninfrac },
      );

      const row = result.recordset?.[0];
      if (!row) {
        return { success: false, message: 'No se encontró la infracción.' };
      }

      // Map positional columns from SP result to named fields
      const vals = Object.values(row);
      const data: Record<string, unknown> = {
        id: String(dto.ninfrac).trim(),
        numeroInfraccion: String(dto.ninfrac).trim(),
        seriePapel: String(vals[0] ?? ''),
        numeroPapel: String(vals[1] ?? ''),
        oficio: String(vals[2] ?? ''),
        fechaAplicacion: this.formatInputDate(vals[3]),
        hora: String(vals[4] ?? '').split(':')[0] ?? '',
        minuto: String(vals[4] ?? '').split(':')[1] ?? '',
        codigoInfraccion: String(vals[5] ?? ''),
        importe: vals[6],
        detalleInfraccion: String(vals[7] ?? ''),
        dosaje: String(vals[8] ?? ''),
        grado: String(vals[9] ?? ''),
        retener: vals[10],
        idLugar: String(vals[11] ?? ''),
        lugar: String(vals[12] ?? ''),
        referencia: String(vals[13] ?? ''),
        codigoPropietario: String(vals[14] ?? ''),
        presento: vals[15],
        nombrePropietario: String(vals[16] ?? ''),
        rucPropietario: String(vals[17] ?? ''),
        direccionPropietario: String(vals[18] ?? ''),
        tipoPropiedad: String(vals[19] ?? ''),
        codigoConductor: String(vals[20] ?? ''),
        nombreConductor: String(vals[21] ?? ''),
        rucConductor: String(vals[22] ?? ''),
        licenciaConductor: String(vals[23] ?? ''),
        direccionConductor: String(vals[24] ?? ''),
        idPlaca: String(vals[25] ?? ''),
        numeroPlaca: String(vals[26] ?? ''),
        tipoVehiculo: String(vals[27] ?? ''),
        anioVehiculo: String(vals[28] ?? ''),
        marcaVehiculo: String(vals[29] ?? ''),
        colorVehiculo: String(vals[30] ?? ''),
        placaSecundaria: String(vals[31] ?? ''),
        cipAuto: String(vals[32] ?? ''),
        detalle: String(vals[33] ?? ''),
        usuario: String(vals[34] ?? ''),
        estacion: String(vals[35] ?? ''),
        fechaIngreso: this.formatInputDate(vals[36]),
        fechaVencimiento: this.formatInputDate(vals[37]),
        taloPapel: String(vals[38] ?? ''),
        responsable: String(vals[39] ?? ''),
        estadoAnterior: String(vals[40] ?? ''),
      };

      this.logger.log(`Detalle de infracción cargado: ${dto.ninfrac}`);
      return { success: true, data, message: 'Detalle cargado.' };
    } catch (error) {
      this.logger.error('Error al cargar detalle de infracción:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al cargar el detalle.',
      };
    }
  }

  /**
   * Busca datos para la Resolución de Sanción (notificar).
   * Legacy: Papeleta01Controller::papeletanotificarAction
   * SP: papeleta.ingreso_papeleta (@msquery=5)
   */
  async buscarResolucionSancion(
    dto: BuscarResolucionSancionDto,
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.ingreso_papeleta',
        { msquery: '5', txtnumeroinfraccion: dto.ninfrac },
      );

      const row = result.recordset?.[0];
      if (!row) {
        return { success: false, message: 'No se encontraron datos para la Resolución de Sanción.' };
      }

      const vals = Object.values(row);
      const data: Record<string, unknown> = {
        seriePapel: String(vals[1] ?? ''),
        taloPapel: String(vals[2] ?? ''),
        numeroPapel: String(vals[3] ?? ''),
        oficio: String(vals[4] ?? ''),
        fechaPapeleta: String(vals[5] ?? ''),
        codigoInfraccion: String(vals[6] ?? ''),
        fechaNotificacion: String(vals[7] ?? ''),
        resolucion: String(vals[8] ?? ''),
        observaciones: String(vals[9] ?? ''),
      };

      this.logger.log(`Resolución de Sanción buscada: ${dto.ninfrac}`);
      return { success: true, data, message: 'Datos cargados.' };
    } catch (error) {
      this.logger.error('Error al buscar resolución de sanción:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al buscar resolución.',
      };
    }
  }

  /**
   * Graba la notificación de Resolución de Sanción.
   * Legacy: Papeleta01Controller::notificarpapeletaAction
   * SP: papeleta.ingreso_papeleta (@msquery=6)
   */
  async grabarResolucionSancion(
    dto: GrabarResolucionSancionDto,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.ingreso_papeleta',
        {
          msquery: '6',
          txtnumeroinfraccion: dto.ninfrac,
          numeronot: dto.numero,
          fechanoti: dto.fecha,
          obsnoti: dto.obs.toUpperCase(),
        },
      );

      const row = result.recordset?.[0];
      const mensaje = row ? String(Object.values(row)[1] ?? 'Registrado') : 'Registrado';

      this.logger.log(`Resolución de Sanción grabada: ${dto.ninfrac}`);
      return { success: true, message: mensaje };
    } catch (error) {
      this.logger.error('Error al grabar resolución de sanción:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al grabar la resolución.',
      };
    }
  }

  /**
   * Lista los estados disponibles para cambio de estado.
   * Legacy: Papeleta01Controller::papeletaestadosAction (@msquery=7)
   * SP: papeleta.ingreso_papeleta (@msquery=7)
   */
  async listarEstados(): Promise<{ success: boolean; data?: Array<{ id: string; nombre: string }>; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.ingreso_papeleta',
        { msquery: '7' },
      );

      const rows = result.recordset ?? [];
      const data = rows.map((row: any) => {
        const vals = Object.values(row);
        return {
          id: String(vals[0] ?? ''),
          nombre: String(vals[1] ?? ''),
        };
      });

      return { success: true, data, message: 'Estados cargados.' };
    } catch (error) {
      this.logger.error('Error al listar estados:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al listar estados.',
      };
    }
  }

  /**
   * Busca datos actuales de cambio de estado de una infracción.
   * Legacy: Papeleta01Controller::papeletaestadosAction (@msquery=9)
   * SP: papeleta.ingreso_papeleta (@msquery=9)
   */
  async buscarCambioEstado(
    dto: BuscarCambioEstadoDto,
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message: string }> {
    try {
      // La llamada al SP (msquery=9) devuelve columnas sin alias en posiciones 7, 8 y 9,
      // lo que hace que el driver mssql las colisione bajo la clave "" y se pierdan.
      // Se ejecuta la misma query del bloque mostrarcambios con alias explícitos.
      const result = await this.db.query<any>(
        `SELECT TOP 1
          t.indice           AS indice,
          t.numapap          AS numapap,
          t.talonario        AS talonario,
          t.numnpap          AS numnpap,
          t.numcorr          AS numcorr,
          CONVERT(VARCHAR(10), t.fecapli, 103) AS fecapli,
          t.codinfr          AS codinfr,
          CASE WHEN CONVERT(VARCHAR(10), ISNULL(n.fecha, CONVERT(DATETIME,'01/01/1900')), 103) = '01/01/1900'
               THEN '' ELSE CONVERT(VARCHAR(10), ISNULL(n.fecha, CONVERT(DATETIME,'01/01/1900')), 103)
          END                AS fechanot,
          ISNULL(n.numero,'') AS numero,
          ISNULL(n.obs,'')    AS obs,
          n.idestado         AS idestado,
          n.usuario          AS usuario,
          n.ws               AS ws,
          ISNULL(CONVERT(VARCHAR(10), n.fechaingr, 103) + ' ' + CONVERT(VARCHAR(8), n.fechaingr, 108), '') AS fechaingr
        FROM papeleta.tramctas t
        LEFT OUTER JOIN papeleta.notificacion n
          ON t.Indice = n.indice AND n.estado = '1' AND ISNULL(n.numero, '') <> 'MODIF'
        WHERE t.Indice = @txtnumeroinfraccion
        ORDER BY n.id DESC`,
        { txtnumeroinfraccion: dto.ninfrac },
      );

      const row = result.recordset?.[0];
      if (!row) {
        return { success: false, message: 'No se encontraron datos de estado.' };
      }

      const r = row as Record<string, any>;

      const fechaModiFormateada = String(r.fechaingr ?? '');

      const data: Record<string, unknown> = {
        seriePapel: String(r.numapap ?? ''),
        taloPapel: String(r.talonario ?? ''),
        numeroPapel: String(r.numnpap ?? ''),
        oficio: String(r.numcorr ?? ''),
        fechaPapeleta: String(r.fecapli ?? ''),
        codigoInfraccion: String(r.codinfr ?? ''),
        fechaNotificacion: this.formatInputDate(r.fechanot),
        resolucion: String(r.numero ?? ''),
        observaciones: String(r.obs ?? ''),
        estadoActual: String(r.idestado ?? ''),
        idEstado: String(r.idestado ?? ''),
        usuario: String(r.usuario ?? ''),
        estacion: String(r.ws ?? ''),
        fechaModificacion: fechaModiFormateada,
      };

      this.logger.log(`Cambio de estado buscado: ${dto.ninfrac}`);
      return { success: true, data, message: 'Datos de estado cargados.' };
    } catch (error) {
      this.logger.error('Error al buscar cambio de estado:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al buscar estado.',
      };
    }
  }

  /**
   * Graba el cambio de estado de una infracción.
   * Legacy: Papeleta01Controller::estadoscambiopapeletaAction
   * SP: papeleta.ingreso_papeleta (@msquery=8)
   */
  async grabarCambioEstado(
    dto: GrabarCambioEstadoDto,
    usuario?: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const userFinal = usuario && usuario.trim() !== '' ? usuario.trim() : 'SISTEMAS';
      const estacion = process.env.COMPUTERNAME || process.env.HOSTNAME || 'SERVER';

      const pad = (n: number) => String(n).padStart(2, '0');
      const now = new Date();
      const fechIngresoStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      let fechanotiStr = '01/01/1900';
      if (dto.fecha && dto.fecha.trim() !== '') {
        const parts = dto.fecha.split('-');
        if (parts.length === 3) {
          fechanotiStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
        } else {
          fechanotiStr = dto.fecha;
        }
      }

      const numInfracInt = Number(dto.ninfrac);
      if (!Number.isInteger(numInfracInt) || numInfracInt <= 0) {
        return { success: false, message: 'Índice de infracción inválido.' };
      }
      const numeronot = dto.numero ?? '';
      const obsnoti = (dto.obs ?? '').toUpperCase();
      const tipoestado = dto.tipoestado;

      await this.db.withTransaction(async (tx) => {
        // 1. UPDATE papeleta.tramctas
        await this.db.executeQueryOnTx(
          tx,
          `UPDATE papeleta.tramctas
           SET estado = @tipoestado,
               fecha_modifica = GETDATE(),
               usuario_modifica = @xidusuario,
               ws_modifica = @xestacion
           WHERE indice = @txtnumeroinfraccion`,
          { tipoestado, xidusuario: userFinal, xestacion: estacion, txtnumeroinfraccion: numInfracInt },
        );

        // 2. INSERT INTO papeleta.notificacion
        await this.db.executeQueryOnTx(
          tx,
          `INSERT INTO papeleta.notificacion(indice, numero, fecha, obs, usuario, ws, fechaingr, idestado)
           VALUES (@txtnumeroinfraccion, @numeronot, CONVERT(DATETIME, @fechanoti, 103), @obsnoti, @xidusuario, @xestacion, CONVERT(DATETIME, @fech_ingreso, 103), @tipoestado)`,
          {
            txtnumeroinfraccion: numInfracInt,
            numeronot,
            fechanoti: fechanotiStr,
            obsnoti,
            xidusuario: userFinal,
            xestacion: estacion,
            fech_ingreso: fechIngresoStr,
            tipoestado,
          },
        );

        // 3. UPDATES segun tipoestado
        if (tipoestado === '29') {
          await this.db.executeQueryOnTx(
            tx,
            `UPDATE caja.mrecibos
             SET tipo = '10.86', tipo_rec = '11.16'
             FROM caja.mrecibos m
             INNER JOIN papeleta.tramctas t ON m.num_docu = LTRIM(RTRIM(t.numapap)) + '-' + LTRIM(RTRIM(t.talonario)) + '-' + LTRIM(RTRIM(t.numnpap))
             WHERE m.tipo_rec IN ('10.86', '25.30') AND t.indice = @txtnumeroinfraccion AND m.estado <> '1'`,
            { txtnumeroinfraccion: numInfracInt },
          );
        } else if (tipoestado === '11') {
          await this.db.executeQueryOnTx(
            tx,
            `UPDATE caja.mrecibos
             SET estado = '2'
             FROM caja.mrecibos m
             INNER JOIN papeleta.tramctas t ON m.num_docu = LTRIM(RTRIM(t.numapap)) + '-' + LTRIM(RTRIM(t.talonario)) + '-' + LTRIM(RTRIM(t.numnpap))
             WHERE m.tipo_rec IN ('10.86', '25.30') AND t.indice = @txtnumeroinfraccion AND m.estado <> '1'`,
            { txtnumeroinfraccion: numInfracInt },
          );
        } else if (tipoestado === '8' || tipoestado === '28') {
          await this.db.executeQueryOnTx(
            tx,
            `UPDATE caja.mrecibos
             SET estado = '2', observacion = @numeronot
             FROM caja.mrecibos m
             INNER JOIN papeleta.tramctas t ON m.num_docu = LTRIM(RTRIM(t.numapap)) + '-' + LTRIM(RTRIM(t.talonario)) + '-' + LTRIM(RTRIM(t.numnpap))
             WHERE m.tipo_rec IN ('10.86', '25.30') AND t.indice = @txtnumeroinfraccion AND m.estado <> '1'`,
            { numeronot, txtnumeroinfraccion: numInfracInt },
          );
        } else if (tipoestado === '2') {
          await this.db.executeQueryOnTx(
            tx,
            `UPDATE caja.mrecibos
             SET estado = '17', observacion = @numeronot
             FROM caja.mrecibos m
             INNER JOIN papeleta.tramctas t ON m.num_docu = LTRIM(RTRIM(t.numapap)) + '-' + LTRIM(RTRIM(t.talonario)) + '-' + LTRIM(RTRIM(t.numnpap))
             WHERE m.tipo_rec IN ('10.86', '25.30') AND t.indice = @txtnumeroinfraccion AND m.estado <> '1'`,
            { numeronot, txtnumeroinfraccion: numInfracInt },
          );
        }
      });

      this.logger.log(`Cambio de estado grabado: ${dto.ninfrac}`);
      return { success: true, message: 'Estado cambiado exitosamente' };
    } catch (error) {
      this.logger.error('Error al grabar cambio de estado:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al cambiar estado.',
      };
    }
  }

  /**
   * Genera una liquidación para impresión de Estado de Cuenta.
   * Legacy: Papeletatransito01Controller::rptliquidacionAction
   * Step 1: [Caja].[sp_Imprime_EstCta_pape] (@buscar=2) - prepara datos
   * Step 2: [Caja].[pa_liquidacion] (@msquery=1) - cabecera
   * Step 3: [Caja].[pa_liquidacion] (@msquery=2) - detalle (por cada fila)
   */
  /**
   * Ejecuta la lógica de cabecera y detalle de pa_liquidacion a partir de filas de deuda existentes.
   */
  private async registrarLiquidacion(
    codigo: string,
    infracLimpia: string,
    usuario: string,
    idrecibo: string,
    effectiveRows: any[],
  ): Promise<{ success: boolean; nliqui?: string; message: string }> {
    try {
      if (!effectiveRows || effectiveRows.length === 0) {
        return { success: false, message: 'No se encontraron datos para la liquidación.' };
      }

      const texto = `${codigo}%1%0%0%*10.86*,*25.30*,*30.98*,*46.34*%0%*${infracLimpia}*%[Caja].[sp_Imprime_EstCta_pape]`;
      const dtz = new Date().toLocaleDateString('es-PE');

      let nliqui = '';
      let idliqui = '';

      const firstRow = effectiveRows[0] as any;
      const monto = Number(firstRow.total_deuda ?? firstRow.total ?? firstRow.saldo ?? 0);
      this.logger.log(`[liquidacion] Step 2 pa_liquidacion(@msquery=1) | monto=${monto} codigo=${codigo}`);

      const headerResult = await this.db.executeProcedure(
        '[Caja].[pa_liquidacion]',
        {
          msquery: 1,
          codigo,
          monto,
          usuario: usuario || 'JMOZO',
          terminal: 'NIMAGEN01',
          observacion: texto,
          fec_venci: dtz,
        },
        {
          msquery: mssql.Int,
          codigo: mssql.VarChar(20),
          monto: mssql.Float,
          usuario: mssql.VarChar(50),
          terminal: mssql.VarChar(50),
          observacion: mssql.NVarChar(4000),
          fec_venci: mssql.VarChar(30),
        },
      );

      const headerRow = headerResult.recordset?.[0];
      if (headerRow) {
        const hr = headerRow as any;
        nliqui = String(hr.nliqui ?? Object.values(hr)[0] ?? '');
        idliqui = String(hr.idliqui ?? Object.values(hr)[1] ?? '');
      }

      if (!nliqui) {
        return { success: false, message: 'No se pudo generar el número de liquidación.' };
      }

      let re = 1;
      for (const dataRow of effectiveRows) {
        const item = dataRow as any;
        const codPre = String(item.cod_pred ?? item.num_docu ?? infracLimpia).trim();
        const annoVal = String(item.anno ?? new Date().getFullYear().toString()).trim();
        const tipoVal = String(item.tipo ?? '10.86').trim();
        const tipoRecVal = String(item.tipo_rec ?? tipoVal).trim();
        const impInsol = Number(item.imp_insol ?? 0);
        const impMora = Number(item.mora ?? 0);
        const descVal = Number(item.descuento ?? 0);
        const idReciboVal = Number(item.idrecibo) || Number(idrecibo) || 0;

        await this.db.executeProcedure(
          '[Caja].[pa_liquidacion]',
          {
            msquery: 2,
            secuencia: re,
            numero: nliqui,
            idrecibo: idReciboVal,
            anno: annoVal,
            cod_pre: codPre,
            anexo: '',
            sub_anexo: '',
            tipo: tipoVal,
            tipo_rec: tipoRecVal,
            periodo: '01',
            imp_insol: impInsol,
            imp_mora: impMora,
            idlq: Number(idliqui) || 0,
            costemi: Number(item.costo_emis ?? 0),
            fact_mora: 0,
            descuento: descVal,
          },
          {
            msquery: mssql.Int,
            secuencia: mssql.Int,
            numero: mssql.VarChar(15),
            idrecibo: mssql.Int,
            anno: mssql.VarChar(10),
            cod_pre: mssql.VarChar(20),
            anexo: mssql.VarChar(10),
            sub_anexo: mssql.VarChar(10),
            tipo: mssql.VarChar(10),
            tipo_rec: mssql.VarChar(10),
            periodo: mssql.VarChar(5),
            imp_insol: mssql.Decimal(18, 2),
            imp_mora: mssql.Decimal(18, 2),
            idlq: mssql.Int,
            costemi: mssql.Decimal(18, 2),
            fact_mora: mssql.Decimal(18, 5),
            descuento: mssql.Decimal(18, 2),
          },
        );
        re++;
      }

      this.logger.log(`Liquidación generada: ${nliqui} para infracción ${infracLimpia}`);
      return { success: true, nliqui, message: 'Liquidación generada.' };
    } catch (error) {
      this.logger.error('Error al registrar liquidación interna:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al registrar la liquidación.',
      };
    }
  }

  async generarLiquidacion(
    dto: GenerarLiquidacionDto,
  ): Promise<{ success: boolean; nliqui?: string; message: string }> {
    try {
      // Step 1: Get data from report SP
      // Must match EXACTLY the SP signature — all 14 params with correct types
      let infracLimpia = (dto.infraccion ?? '').replace(/\s+/g, '');
      const parts = infracLimpia.split('-');
      if (parts.length === 3 && /^\d+$/.test(parts[2])) {
        infracLimpia = `${parts[0]}-${parts[1]}-${parts[2].padStart(6, '0')}`;
      }
      const spParams = {
        buscar: 2,
        codigo: dto.codigo,
        resumen: 1,
        detalle: 0,
        agrupar: 0,
        annos: '',
        tipos: '*10.86*,*25.30*,*30.98*,*46.34*',
        tiporec: '',
        perio: '',
        predio: '',
        estado: '0',
        criterio: 0,
        vehiculo: '',
        fracciona: `*${infracLimpia}*`,
      };
      const spTypes = {
        buscar: mssql.Int,
        codigo: mssql.VarChar(20),
        resumen: mssql.Int,
        detalle: mssql.Int,
        agrupar: mssql.Int,
        annos: mssql.NVarChar(2000),
        tipos: mssql.NVarChar(2000),
        tiporec: mssql.NVarChar(2000),
        perio: mssql.NVarChar(2000),
        predio: mssql.NVarChar(2000),
        estado: mssql.VarChar(1),
        criterio: mssql.Int,
        vehiculo: mssql.NVarChar(2000),
        fracciona: mssql.NVarChar(2000),
      };

      this.logger.log(
        `[liquidacion] Calling sp_Imprime_EstCta_pape | codigo=${dto.codigo} infraccion=${dto.infraccion} usuario=${dto.usuario}`,
      );
      const dataResult = await this.db.executeProcedure(
        '[Caja].[sp_Imprime_EstCta_pape]',
        spParams,
        spTypes,
      );

      const rows = dataResult.recordset ?? [];
      const allResultSets = dataResult.recordsets ?? [];
      const effectiveRows = rows.length > 0 ? rows : (allResultSets.length > 1 ? allResultSets[1] ?? [] : []);
      if (!effectiveRows || effectiveRows.length === 0) {
        return { success: false, message: 'No se encontraron datos para la liquidación.' };
      }

      return await this.registrarLiquidacion(
        dto.codigo,
        infracLimpia,
        dto.usuario,
        dto.idrecibo,
        effectiveRows,
      );
    } catch (error) {
      this.logger.error('Error al generar liquidación:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al generar la liquidación.',
      };
    }
  }

  /**
   * Búsqueda paginada de propietarios.
   * Legacy: Papeletatransito01Controller::consultapropieAction
   * SP: papeleta.consultapropie (@msquery=1 count, @msquery=2 rows)
   */
  async consultaPropietario(
    dto: ConsultaPropietarioDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<PropietarioRow>; message: string }> {
    try {
      const { propieta, page, limit } = dto;
      const start = page > 1 ? (page - 1) * limit + 1 : (page - 1) * limit;
      const end = limit * page;

      const [total, rowsResult] = await Promise.all([
        this.getLookupCount(`propie:${propieta}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.consultapropie', { msquery: '1', propie: propieta });
          return Number(Object.values(r.recordset?.[0] ?? {})[0] ?? 0);
        }),
        this.db.executeProcedure('papeleta.consultapropie', { msquery: '2', propie: propieta, start, end }),
      ]);

      const rows: PropietarioRow[] = (rowsResult.recordset ?? []).map((row: any) => {
        const v = Object.values(row);
        return {
          idpropie: String(v[0] ?? ''),
          propietario: String(v[1] ?? ''),
          docu: String(v[2] ?? ''),
          tarjeta: String(v[3] ?? ''),
          direccion: String(v[4] ?? ''),
        };
      });

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaPropietario:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de propietario.' };
    }
  }

  /**
   * Búsqueda paginada de conductores.
   * Legacy: Papeletatransito01Controller::consultaconducAction
   * SP: papeleta.consultaconduc (@msquery=1 count, @msquery=2 rows)
   */
  async consultaConductor(
    dto: ConsultaConductorDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<ConductorRow>; message: string }> {
    try {
      const { conductor, dni, page, limit } = dto;
      const start = page > 1 ? (page - 1) * limit + 1 : (page - 1) * limit;
      const end = limit * page;

      const [total, rowsResult] = await Promise.all([
        this.getLookupCount(`conduc:${conductor}:${dni}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.consultaconduc', { msquery: '1', conduc: conductor, dni });
          return Number(Object.values(r.recordset?.[0] ?? {})[0] ?? 0);
        }),
        this.db.executeProcedure('papeleta.consultaconduc', { msquery: '2', conduc: conductor, dni, start, end }),
      ]);

      const rows: ConductorRow[] = (rowsResult.recordset ?? []).map((row: any) => {
        const v = Object.values(row);
        return {
          idconduc: String(v[0] ?? ''),
          conductor: String(v[1] ?? ''),
          docu: String(v[2] ?? ''),
          licencia: String(v[3] ?? ''),
          direccion: String(v[4] ?? ''),
        };
      });

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaConductor:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de conductor.' };
    }
  }

  /**
   * Búsqueda paginada de placas.
   * Legacy: Papeletatransito01Controller::consultaplacaAction
   * SP: papeleta.proc_placa (@msquery=6 count, @msquery=7 rows)
   */
  async consultaPlaca(
    dto: ConsultaPlacaDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<PlacaRow>; message: string }> {
    try {
      const { placa, page, limit } = dto;
      const start = page > 1 ? (page - 1) * limit + 1 : (page - 1) * limit;
      const end = limit * page;

      const [total, rowsResult] = await Promise.all([
        this.getLookupCount(`placa:${placa}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.proc_placa', { msquery: '6', codplaca: placa });
          return Number(Object.values(r.recordset?.[0] ?? {})[0] ?? 0);
        }),
        this.db.executeProcedure('papeleta.proc_placa', { msquery: '7', codplaca: placa, start, end }),
      ]);

      const rows: PlacaRow[] = (rowsResult.recordset ?? []).map((row: any) => {
        const v = Object.values(row);
        return {
          idtramplac: String(v[0] ?? ''),
          codplac: String(v[1] ?? '').trim(),
          codplacSec: String(v[10] ?? '').trim(),
          tipvehi: String(v[2] ?? ''),
          codmarc: String(v[3] ?? ''),
          codcolo: String(v[4] ?? ''),
          desvehi: String(v[13] ?? ''),
          desmarc: String(v[14] ?? ''),
          aniofab: String(v[12] ?? ''),
          descolor: String(v[15] ?? ''),
        };
      });

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaPlaca:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de placa.' };
    }
  }

  /**
   * Búsqueda paginada de policías por CIP.
   * Legacy: Papeletatransito01Controller::consultapoliciaAction
   * SP: papeleta.proc_placa (@msquery=8 count, @msquery=9 rows)
   */
  async consultaPolicia(
    dto: ConsultaPoliciaDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<PoliciaRow>; message: string }> {
    try {
      const { cip, page, limit } = dto;
      const start = page > 1 ? (page - 1) * limit + 1 : (page - 1) * limit;
      const end = limit * page;

      const [total, rowsResult] = await Promise.all([
        this.getLookupCount(`policia:${cip}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.proc_placa', { msquery: '8', cip });
          return Number(Object.values(r.recordset?.[0] ?? {})[0] ?? 0);
        }),
        this.db.executeProcedure('papeleta.proc_placa', { msquery: '9', cip, start, end }),
      ]);

      const rows: PoliciaRow[] = (rowsResult.recordset ?? []).map((row: any) => {
        const v = Object.values(row);
        return {
          id: String(v[0] ?? ''),
          ncip: String(v[1] ?? ''),
          datos: String(v[2] ?? ''),
        };
      });

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaPolicia:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de policía.' };
    }
  }

  /**
   * Búsqueda paginada de lugares de infracción.
   * Legacy: Papeletatransito01Controller::consultalugarAction
   * SP: papeleta.lugar_infrac (@msquery=1 count, @msquery=2 rows)
   */
  async consultaLugar(
    dto: ConsultaLugarDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<LugarRow>; message: string }> {
    try {
      const { cmbtipolugar, nlugar, cmbtipocalle, ncalle, page, limit } = dto;
      const start = page > 1 ? (page - 1) * limit + 1 : (page - 1) * limit;
      const end = limit * page;

      // Si cmbtipocalle o cmbtipolugar vienen vacíos "", pasar 0 para evitar 'Error converting data type varchar to int.'
      const tvia = cmbtipocalle && cmbtipocalle.trim() !== '' ? Number(cmbtipocalle) || 0 : 0;
      const tjunta = cmbtipolugar && cmbtipolugar.trim() !== '' ? Number(cmbtipolugar) || 0 : 0;
      const via = ncalle ?? '';
      const junta = nlugar ?? '';

      const [total, rowsResult] = await Promise.all([
        this.getLookupCount(`lugar:${tvia}:${via}:${tjunta}:${junta}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.lugar_infrac', { msquery: 1, tvia, via, tjunta, junta });
          return Number(Object.values(r.recordset?.[0] ?? {})[0] ?? 0);
        }),
        this.db.executeProcedure('papeleta.lugar_infrac', { msquery: 2, tvia, via, tjunta, junta, start, end }),
      ]);

      const rows: LugarRow[] = (rowsResult.recordset ?? []).map((row: any) => {
        const v = Object.values(row);
        return {
          id: String(v[0] ?? ''),
          tvia: String(v[1] ?? ''),
          via: String(v[2] ?? ''),
          tlugar: String(v[3] ?? ''),
          lugar: String(v[4] ?? ''),
        };
      });

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaLugar:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de lugar.' };
    }
  }

  /**
   * Busca datos para envío a coactivo.
   * Legacy: Papeletatransito01Controller::papeletacoactivoAction
   * SP: papeleta.envioacoactivo (@msquery=1, @txtnumeroinfraccion)
   */
  async buscarEnvioCoactivo(
    dto: BuscarEnvioCoactivoDto,
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.envioacoactivo',
        { msquery: '1', txtnumeroinfraccion: dto.ninfrac },
      );

      const row = result.recordset?.[0];
      if (!row) {
        return { success: false, message: 'No se encontraron datos para el envío a coactivo.' };
      }

      const vals = Object.values(row);
      const data: Record<string, unknown> = {
        seriePapel: String(vals[1] ?? ''),
        taloPapel: String(vals[2] ?? ''),
        numeroPapel: String(vals[3] ?? ''),
        oficio: String(vals[4] ?? ''),
        fechaPapeleta: String(vals[5] ?? ''),
        codigoInfraccion: String(vals[6] ?? ''),
      };

      this.logger.log(`Datos envío coactivo buscados: ${dto.ninfrac}`);
      return { success: true, data, message: 'Datos cargados.' };
    } catch (error) {
      this.logger.error('Error al buscar datos envío coactivo:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al buscar datos envío coactivo.',
      };
    }
  }

  /**
   * Graba el envío a coactivo.
   * Legacy: Papeletatransito01Controller::grabarenviarcoactivoAction
   * SP: papeleta.envioacoactivo (@msquery=2)
   */
  async grabarEnvioCoactivo(
    dto: GrabarEnvioCoactivoDto,
    idusuario: string,
    estacion: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const now = new Date();
      const fech_ingreso = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      const result = await this.db.executeProcedure(
        'papeleta.envioacoactivo',
        {
          msquery: '2',
          txtnumeroinfraccion: dto.ninfrac,
          xidusuario: idusuario,
          xestacion: estacion,
          xfech_ingreso: fech_ingreso,
          xobservacion: (dto.observacion ?? '').toUpperCase(),
        },
      );

      const row = result.recordset?.[0];
      const mensaje = row ? String(Object.values(row)[1] ?? 'Enviado a Coactivo') : 'Enviado a Coactivo';

      this.logger.log(`Envío a coactivo grabado: ${dto.ninfrac}`);
      return { success: true, message: mensaje };
    } catch (error) {
      this.logger.error('Error al grabar envío a coactivo:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al enviar a coactivo.',
      };
    }
  }

  /**
   * Consulta escala de infracciones / multas.
   * Legacy: Papeleta01Controller::infraccionAction / Papeletatransito01Controller::infraccionAction
   * SP: papeleta.consulta_infrac (@msquery=4 para total, @msquery=5 para lista)
   */
  async consultaInfracciones(
    dto: ConsultaInfraccionesDto,
  ): Promise<{ success: boolean; data?: SearchPagedResult<InfraccionMultaRow>; message: string }> {
    try {
      const { busqueda, page = 1, limit = 15 } = dto;
      const term = (busqueda ?? '').trim();
      const start = (page - 1) * limit + 1;
      const end = page * limit;
      const anioActual = new Date().getFullYear().toString();

      const [total, dataRes] = await Promise.all([
        this.getLookupCount(`infrac:${term}:${anioActual}`, page, async () => {
          const r = await this.db.executeProcedure('papeleta.consulta_infrac', { msquery: '4', filtro: term, anio: anioActual });
          return r.recordset?.[0] ? Number(Object.values(r.recordset[0])[0] ?? 0) : 0;
        }),
        this.db.executeProcedure('papeleta.consulta_infrac', {
          msquery: '5',
          filtro: term,
          anio: anioActual,
          start,
          end,
        }),
      ]);

      const rows: InfraccionMultaRow[] = (dataRes.recordset ?? []).map((r: any, idx: number) => ({
        id: String(r.row ?? idx + 1),
        codigo: String(r.tif_infracc ?? r.codigo ?? ''),
        tenor: String(r.tinf_des ?? r.tenor ?? ''),
        porcentaje: String(r.porcentaje ?? '0'),
        vehiculo: String(r.desvehi ?? 'TODOS'),
        uit: String(r.uit ?? '5500.00'),
        monto: String(r.valor ?? r.monto ?? '0.00'),
      }));

      return { success: true, data: { total, rows }, message: 'OK' };
    } catch (error) {
      this.logger.error('Error en consultaInfracciones:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en búsqueda de multas.' };
    }
  }

  /**
   * Registra una nueva calle y junta (Lugar de infracción).
   * Legacy: Papeletatransito01Controller::grabarjucaAction
   * SP: papeleta.lugar_infrac (@msquery=5)
   */
  async grabarJuca(dto: {
    cmbtipocallen?: string;
    txtncallen?: string;
    cmbtipolugarn?: string;
    txtnlugarn?: string;
    tipoCalle?: string;
    nombreCalle?: string;
    tipoLugar?: string;
    nombreLugar?: string;
  }): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const tvia = dto.cmbtipocallen ?? dto.tipoCalle ?? '';
      const via = (dto.txtncallen ?? dto.nombreCalle ?? '').toUpperCase();
      const tjunta = dto.cmbtipolugarn ?? dto.tipoLugar ?? '';
      const junta = (dto.txtnlugarn ?? dto.nombreLugar ?? '').toUpperCase();

      const result = await this.db.executeProcedure('papeleta.lugar_infrac', {
        msquery: '5',
        tvia,
        via,
        tjunta,
        junta,
      });

      const msg = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? 'Registrado') : 'Registrado';
      return { success: true, data: msg, message: msg };
    } catch (error) {
      this.logger.error('Error en grabarJuca:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al registrar calle/junta.' };
    }
  }

  /**
   * Registra o actualiza un conductor/propietario.
   * Legacy: Papeletatransito01Controller::grabarconproAction
   * SP: papeleta.nuevoingreso
   */
  async grabarConPro(dto: {
    tipoper?: string;
    cmbtipoper?: string;
    txtaprz: string;
    txtapmater?: string;
    txtnombre?: string;
    txtdniruc: string;
    txtnlicencia?: string;
    txtntarjeta?: string;
    txtdomicilio?: string;
    txtdnumero?: string;
    txtdmanzana?: string;
    txtdlote?: string;
    txtidlugar?: string;
    idconductor?: string;
    txtemail?: string;
    usuario?: string;
    estacion?: string;
  }): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const mquery = !dto.idconductor ? '1' : '2';
      const result = await this.db.executeProcedure('papeleta.nuevoingreso', {
        mquery,
        tipoing: (dto.tipoper ?? 'DNI').toUpperCase(),
        tipoper: dto.cmbtipoper ?? '1',
        aprz: (dto.txtaprz ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        apmater: (dto.txtapmater ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        nombre: (dto.txtnombre ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        dniruc: (dto.txtdniruc ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        nlicencia: (dto.txtnlicencia ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        ntarjeta: (dto.txtntarjeta ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        domicilio: (dto.txtdomicilio ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        dnumero: (dto.txtdnumero ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        dmanzana: (dto.txtdmanzana ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        dlote: (dto.txtdlote ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase(),
        idlugar: (dto.txtidlugar ?? '').trim().toUpperCase(),
        xidusuario: (dto.usuario ?? 'SIGMUN').trim().toUpperCase(),
        xestacion: (dto.estacion ?? 'SYSTEM').trim().toUpperCase(),
        idconductor: (dto.idconductor ?? '').trim(),
        email: (dto.txtemail ?? '').replace(/[\t\r\n]+/g, '').trim().toLowerCase(),
      });

      // El SP papeleta.nuevoingreso devuelve "mensaje/C" (conductor) o "mensaje/P" (propietario),
      // o "Error..." cuando no se pudo grabar (p.ej. DNI ya ingresado).
      const raw = result.recordset?.[0] ? String(Object.values(result.recordset[0])[0] ?? '') : '';
      if (!raw || raw.toUpperCase().startsWith('ERROR')) {
        return { success: false, message: raw || 'No se pudo registrar la persona.' };
      }
      const msg = raw.split('/')[0]?.trim() || 'Registrado exitosamente';
      return { success: true, data: msg, message: msg };
    } catch (error) {
      this.logger.error('Error en grabarConPro:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al registrar persona.' };
    }
  }

  /**
   * Obtiene combos de Tipo de Vía y Tipo de Lugar desde papeleta.lugar_infrac.
   * Legacy: Papeletatransito01Controller::lugarpapeAction (@msquery=3 para tlugar, @msquery=4 para tvia)
   */
  async obtenerCombosLugar(): Promise<{
    success: boolean;
    data?: {
      tiposVia: Array<{ id: string; descripcion: string }>;
      tiposLugar: Array<{ id: string; descripcion: string }>;
    };
    message: string;
  }> {
    try {
      const [viaRes, lugarRes] = await Promise.all([
        this.db.executeProcedure('papeleta.lugar_infrac', { msquery: '4' }),
        this.db.executeProcedure('papeleta.lugar_infrac', { msquery: '3' }),
      ]);
      const tiposVia = (viaRes.recordset ?? []).map((r: any) => ({
        id: String(Object.values(r)[0] ?? ''),
        descripcion: String(Object.values(r)[1] ?? ''),
      })).filter((item: any) => item.id !== '00' && item.id !== '');

      const tiposLugar = (lugarRes.recordset ?? []).map((r: any) => ({
        id: String(Object.values(r)[0] ?? ''),
        descripcion: String(Object.values(r)[1] ?? ''),
      })).filter((item: any) => item.id !== '00' && item.id !== '');

      return {
        success: true,
        data: { tiposVia, tiposLugar },
        message: 'OK',
      };
    } catch (error) {
      this.logger.error('Error al obtener combos de lugar:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al cargar combos de lugar.',
      };
    }
  }

  // ── Reportes: obtener datos estructurados para plantillas HTML ────────────

  /**
   * Obtiene datos del Estado de Cuenta para la plantilla HTML del reporte.
   * SP: papeleta.sp_Imprime_EstCta_record (@buscar=0, @placa, @conductor, @dni, @estado)
   */
  async obtenerDatosReporteEstadoCuenta(dto: ReporteEstadoCuentaDto): Promise<{ success: boolean; data?: any; nliqui?: string; message: string }> {
    try {
      let infracLimpia = (dto.ninfrac ?? '').replace(/\s+/g, '');
      const parts = infracLimpia.split('-');
      if (parts.length === 3 && /^\d+$/.test(parts[2])) {
        infracLimpia = `${parts[0]}-${parts[1]}-${parts[2].padStart(6, '0')}`;
      }

      // Consultar estado en caja.mrecibos igual que AUTOLIQUIDADOR pitService.ts
      let estadoFiltro = '0';
      if (infracLimpia) {
        try {
          const estRes = await this.db.query(
            `SELECT TOP 1 estado FROM caja.mrecibos (NOLOCK) WHERE num_docu = @numDocu`,
            { numDocu: infracLimpia },
          );
          const estRow = estRes.recordset?.[0] as any;
          if (estRow && estRow.estado != null) {
            estadoFiltro = String(estRow.estado).trim();
          }
        } catch {
          // fallback
        }
      }

      const spParams = {
        buscar: 2,
        codigo: dto.codigo ?? '',
        resumen: 1,
        detalle: 0,
        agrupar: 0,
        annos: '',
        tipos: '*10.86*,*25.30*,*30.98*,*46.34*',
        tiporec: '',
        perio: '',
        predio: '',
        estado: estadoFiltro,
        criterio: 0,
        vehiculo: '',
        fracciona: infracLimpia ? `*${infracLimpia}*` : '',
      };

      const spTypes = {
        buscar: mssql.Int,
        codigo: mssql.Char(7),
        resumen: mssql.Int,
        detalle: mssql.Int,
        agrupar: mssql.Int,
        annos: mssql.NVarChar(2000),
        tipos: mssql.NVarChar(2000),
        tiporec: mssql.NVarChar(2000),
        perio: mssql.NVarChar(2000),
        predio: mssql.NVarChar(2000),
        estado: mssql.VarChar(1),
        criterio: mssql.Int,
        vehiculo: mssql.NVarChar(2000),
        fracciona: mssql.NVarChar(2000),
      };

      const result = await this.db.executeProcedure(
        '[Caja].[sp_Imprime_EstCta_pape]',
        spParams,
        spTypes,
      );

      const rows = result.recordset ?? [];
      const allResultSets = result.recordsets ?? [];
      const effectiveRows = rows.length > 0 ? rows : (allResultSets.length > 1 ? allResultSets[1] ?? [] : []);

      this.logger.log(
        `Reporte EstadoCuenta ([Caja].[sp_Imprime_EstCta_pape]): ${effectiveRows.length} filas para ninfrac=${dto.ninfrac} (codigo=${dto.codigo})`,
      );

      let nliqui: string | undefined = undefined;
      if (dto.generarLiquidacion && effectiveRows.length > 0) {
        const liqResult = await this.registrarLiquidacion(
          dto.codigo,
          infracLimpia,
          dto.usuario,
          dto.idrecibo,
          effectiveRows,
        );
        if (liqResult.success && liqResult.nliqui) {
          nliqui = liqResult.nliqui;
        }
      }

      return { success: true, data: effectiveRows, nliqui, message: 'OK' };
    } catch (error) {
      this.logger.error('Error al obtener datos de Estado de Cuenta:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener datos del Estado de Cuenta.',
      };
    }
  }

  /**
   * Obtiene datos del Certificado de No Adeudo para la plantilla HTML del reporte.
   * SP: papeleta.sp_Imprime_Certificadonoadeudo (@buscar=2, @ninfrac, @numingr, @operador)
   */
  async obtenerDatosReporteCertificado(dto: ReporteCertificadoNoAdeudoDto): Promise<{ success: boolean; data?: any; message: string }> {
    try {
      const ninfracInt = parseInt(dto.ninfrac, 10) || 0;
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadonoadeudo',
        {
          buscar: 2,
          ninfrac: ninfracInt,
          numingr: dto.numingr ?? '',
          operador: dto.operador ?? '',
        },
        {
          buscar: mssql.Int,
          ninfrac: mssql.Int,
          numingr: mssql.VarChar(15),
          operador: mssql.VarChar(50),
        },
      );
      const rows = result.recordset ?? [];
      this.logger.log(`Reporte Certificado NoAdeudo: ${rows.length} fila(s) para ninfrac=${dto.ninfrac}`);
      const data = (rows[0] ?? null) as any;
      if (data?.fecha) {
        data.fecha = this.traducirMesEnFecha(String(data.fecha));
      }
      return { success: true, data, message: 'OK' };
    } catch (error) {
      this.logger.error('Error al obtener datos del Certificado de No Adeudo:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener datos del Certificado de No Adeudo.',
      };
    }
  }

  /**
   * Obtiene datos del Certificado de Gravamen para la plantilla HTML del reporte.
   * SP: papeleta.sp_Imprime_Certificadogravamen (@buscar=2, @ninfrac, @numingr, @operador)
   */
  async obtenerDatosReporteGravamen(dto: ReporteGravamenDto): Promise<{ success: boolean; data?: any; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.sp_Imprime_Certificadogravamen',
        {
          buscar: 2,
          ninfrac: parseInt(dto.ninfrac, 10),
          numingr: dto.numingr,
          operador: dto.operador,
        },
      );
      const rows = result.recordset ?? [];
      this.logger.log(`Reporte Gravamen: ${rows.length} fila(s) para ninfrac=${dto.ninfrac}`);
      return { success: true, data: rows, message: 'OK' };
    } catch (error) {
      this.logger.error('Error al obtener datos del Certificado de Gravamen:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener datos del Certificado de Gravamen.',
      };
    }
  }

  /**
   * Obtiene datos de la Resolución de Sanción para la plantilla HTML del reporte.
   * SP: papeleta.rpt_reslsanc (@idtramctas, @xidusuario, @xestacion)
   */
  async obtenerDatosReporteResolucionSancion(dto: ReporteResolucionSancionDto): Promise<{ success: boolean; data?: any; message: string }> {
    try {
      const result = await this.db.executeProcedure(
        'papeleta.rpt_reslsanc',
        {
          idtramctas: dto.idtramctas,
          xidusuario: dto.usuario,
          xestacion: dto.estacion,
        },
      );
      const rows = result.recordset ?? [];
      this.logger.log(`Reporte ResolucionSancion: ${rows.length} fila(s) para idtramctas=${dto.idtramctas}`);
      return { success: true, data: rows[0] ?? null, message: 'OK' };
    } catch (error) {
      this.logger.error('Error al obtener datos de la Resolución de Sanción:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al obtener datos de la Resolución de Sanción.',
      };
    }
  }

  /**
   * Combos de Tipo de Vehículo, Marca y Color para el formulario de placa.
   * Legacy: Papeletatransito01Controller::formuplacaAction
   * SP: papeleta.proc_placa (@msquery=2 tipos vehículo, @msquery=3 marcas, @msquery=4 colores)
   */
  async obtenerCombosPlaca(): Promise<{
    success: boolean;
    data?: {
      tipos: Array<{ id: string; descripcion: string }>;
      marcas: Array<{ id: string; descripcion: string }>;
      colores: Array<{ id: string; descripcion: string }>;
    };
    message: string;
  }> {
    try {
      const toCombo = (rows: any[]): Array<{ id: string; descripcion: string }> =>
        (rows ?? []).map((r: any) => {
          const v = Object.values(r);
          return { id: String(v[0] ?? ''), descripcion: String(v[1] ?? '') };
        }).filter((item: any) => item.id !== '' && item.id !== '0' && item.id !== '00');

      const [tiposRes, marcasRes, coloresRes] = await Promise.all([
        this.db.executeProcedure('papeleta.proc_placa', { msquery: '2' }),
        this.db.executeProcedure('papeleta.proc_placa', { msquery: '3' }),
        this.db.executeProcedure('papeleta.proc_placa', { msquery: '4' }),
      ]);

      return {
        success: true,
        data: {
          tipos: toCombo(tiposRes.recordset ?? []),
          marcas: toCombo(marcasRes.recordset ?? []),
          colores: toCombo(coloresRes.recordset ?? []),
        },
        message: 'OK',
      };
    } catch (error) {
      this.logger.error('Error en obtenerCombosPlaca:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al obtener combos de placa.' };
    }
  }

  /**
   * Registra o actualiza una placa.
   * Legacy: Papeletatransito01Controller::grabarplacaAction
   * SP: papeleta.sp_placareg (@mquery=1 nuevo, @mquery=2 modificar, @mquery=4 cambio de placa)
   */
  async grabarPlaca(dto: {
    mquery?: number;
    idtramplac?: number;
    codplac: string;
    codplac1?: string;
    tipvehi?: string;
    codmarc?: string;
    codcolo?: string;
    aniofab?: string;
    formalidad?: string;
    codigo?: string;
    estado?: string;
    usuario?: string;
    estacion?: string;
    fechIngreso?: string;
  }): Promise<{ success: boolean; data?: string; message: string }> {
    try {
      const mquery = dto.mquery ?? 1;
      const result = await this.db.executeProcedure('papeleta.sp_placareg', {
        mquery,
        xidtramplac: String(dto.idtramplac ?? '0'),
        xcodplac: (dto.codplac ?? '').trim().toUpperCase(),
        xcodplac1: (dto.codplac1 ?? '').trim().toUpperCase(),
        xtipvehi: dto.tipvehi ?? '1',
        xcodmarc: dto.codmarc ?? '',
        xcodcolo: dto.codcolo ?? '',
        xusuario: (dto.usuario ?? 'SIGMUN').trim().toUpperCase(),
        xestacion: (dto.estacion ?? 'SYSTEM').trim().toUpperCase(),
        xfech_ingreso: dto.fechIngreso ?? new Date().toISOString(),
        codigo: dto.codigo ?? '0',
        xestado: dto.estado ?? '1',
        xformal: (dto.formalidad ?? 'Informal').trim(),
        [`xa\u00f1of`]: (dto.aniofab ?? '').trim(),
      });

      // El SP sp_placareg devuelve "select '','Registro Ingresado'".
      // El driver mssql agrupa las columnas anónimas como { '': ['', 'Registro Ingresado'] }.
      const firstVal = Object.values(result.recordset?.[0] ?? {})[0];
      const raw = String(Array.isArray(firstVal) ? (firstVal[1] ?? firstVal[0] ?? '') : (firstVal ?? ''));
      if (!raw || raw.toUpperCase().startsWith('ERROR')) {
        return { success: false, message: raw || 'No se pudo registrar la placa.' };
      }
      return { success: true, data: raw, message: raw };
    } catch (error) {
      this.logger.error('Error en grabarPlaca:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al registrar placa.' };
    }
  }

  /**
   * Traduce el nombre del mes en inglés a español en strings con formato
   * "D del mes de MonthName de YYYY" (producido por SQL Server DateName en inglés).
   */
  private traducirMesEnFecha(fecha: string): string {
    const meses: Record<string, string> = {
      January: 'Enero', February: 'Febrero', March: 'Marzo',
      April: 'Abril', May: 'Mayo', June: 'Junio',
      July: 'Julio', August: 'Agosto', September: 'Setiembre',
      October: 'Octubre', November: 'Noviembre', December: 'Diciembre',
    };
    return fecha.replace(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g,
      (mes) => meses[mes] ?? mes,
    );
  }

  /**
   * Obtiene el historial de modificaciones / auditoría de una papeleta.
   */
  async obtenerHistorialModificaciones(
    ninfrac: string,
  ): Promise<{
    success: boolean;
    data?: Array<{
      id: string;
      fechaHora: string;
      usuario: string;
      estacion: string;
      campo: string;
      valorAnterior: string;
      valorNuevo: string;
      observacion: string;
    }>;
    message: string;
  }> {
    try {
      const cleanNinfrac = (ninfrac ?? '').trim();
      if (!cleanNinfrac) {
        return { success: false, message: 'Número de papeleta no válido.' };
      }

      // Obtener mapeo de estados
      let estadoMap: Record<string, string> = {};
      try {
        const estRes = await this.listarEstados();
        if (estRes.success && estRes.data) {
          estadoMap = estRes.data.reduce((acc, item) => {
            acc[item.id] = item.nombre;
            return acc;
          }, {} as Record<string, string>);
        }
      } catch {
        // ignora si falla
      }

      const isOnlyDigits = /^\d+$/.test(cleanNinfrac);
      const pInt = isOnlyDigits ? parseInt(cleanNinfrac, 10) : 0;
      const numnpapVal = cleanNinfrac.includes('-') ? cleanNinfrac.split('-').pop()! : cleanNinfrac;

      let resolvedIndice: string | null = null;
      try {
        const tramRes = await this.db.query<any>(
          `SELECT TOP 1 Indice FROM papeleta.tramctas 
           WHERE CAST(Indice AS VARCHAR) = @cleanNinfrac 
              OR numnpap = @numnpapVal
              OR (numapap + '-' + talonario + '-' + numnpap) = @cleanNinfrac`,
          { cleanNinfrac, numnpapVal },
        );
        if (tramRes.recordset?.[0]?.Indice != null) {
          resolvedIndice = String(tramRes.recordset[0].Indice).trim();
        }
      } catch {
        // ignora si falla
      }

      const resolvedInt = resolvedIndice ? parseInt(resolvedIndice, 10) : 0;

      const queryResult = await this.db.query<any>(
        `SELECT DISTINCT
          n.id,
          ISNULL(n.fechaingr, n.fecha) AS sortFecha,
          ISNULL(CONVERT(VARCHAR(10), ISNULL(n.fechaingr, n.fecha), 103) + ' ' + CONVERT(VARCHAR(8), ISNULL(n.fechaingr, n.fecha), 108), '') AS fechaHora,
          ISNULL(n.usuario, 'SISTEMA') AS usuario,
          ISNULL(n.ws, 'ESTACION-01') AS estacion,
          ISNULL(n.idestado, '') AS idestado,
          ISNULL(n.obs, '') AS observacion,
          ISNULL(n.numero, '') AS numeroResolucion
        FROM papeleta.notificacion n
        WHERE (n.indice = @pInt AND @pInt > 0)
           OR (n.indice = @resolvedInt AND @resolvedInt > 0)
           OR CAST(n.indice AS VARCHAR) = @cleanNinfrac
           OR (@resolvedIndice IS NOT NULL AND CAST(n.indice AS VARCHAR) = @resolvedIndice)
        ORDER BY sortFecha DESC, n.id DESC`,
        { pInt, resolvedInt, cleanNinfrac, resolvedIndice: resolvedIndice ?? '' },
      );

      const rows = queryResult.recordset ?? [];

      const data = rows.map((r: any, idx: number) => {
        const nextRow = rows[idx + 1];
        const numRes = String(r.numeroResolucion ?? '').trim().toUpperCase();
        const estadoDesc = estadoMap[String(r.idestado ?? '').trim()] || String(r.idestado ?? '');

        if (numRes === 'MODIF') {
          const obsStr = String(r.observacion ?? '').trim();
          // Separar múltiples cambios si vinieran en la misma observación
          const firstChange = obsStr.split(' ; ')[0] ?? obsStr;
          const colonIdx = firstChange.indexOf(':');

          let campoNombre = 'Edición de Infracción';
          let valAnt = 'ANTERIOR';
          let valNue = firstChange;

          if (colonIdx !== -1) {
            campoNombre = firstChange.substring(0, colonIdx).trim();
            const rest = firstChange.substring(colonIdx + 1).trim();
            const parts = rest.split(/→|\?|->/);
            if (parts.length >= 2) {
              valAnt = parts[0].trim();
              valNue = parts[1].trim();
            } else {
              valNue = rest;
            }
          } else {
            const parts = firstChange.split(/→|\?|->/);
            if (parts.length >= 2) {
              valAnt = parts[0].trim();
              valNue = parts[1].trim();
            }
          }

          return {
            id: String(r.id ?? idx),
            fechaHora: String(r.fechaHora ?? ''),
            usuario: String(r.usuario ?? '').trim(),
            estacion: String(r.estacion ?? '').trim(),
            campo: campoNombre,
            valorAnterior: valAnt,
            valorNuevo: valNue,
            observacion: obsStr,
          };
        }

        const nextEstadoDesc = nextRow
          ? (estadoMap[String(nextRow.idestado ?? '').trim()] || String(nextRow.idestado ?? 'INICIAL'))
          : 'REGISTRO INICIAL';

        return {
          id: String(r.id ?? idx),
          fechaHora: String(r.fechaHora ?? ''),
          usuario: String(r.usuario ?? '').trim(),
          estacion: String(r.estacion ?? '').trim(),
          campo: r.numeroResolucion ? `Resolución (${r.numeroResolucion}) / Estado` : 'Estado Infracción',
          valorAnterior: String(nextEstadoDesc).trim(),
          valorNuevo: String(estadoDesc || r.idestado).trim(),
          observacion: String(r.observacion ?? '').trim(),
        };
      });

      return {
        success: true,
        data,
        message: data.length > 0 ? 'Historial obtenido correctamente.' : 'No se registraron modificaciones previas.',
      };
    } catch (error) {
      this.logger.error('Error al obtener historial de modificaciones:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error al consultar historial.',
      };
    }
  }

  // ── Costas de Infracción ──────────────────────────────────
  // Legacy: BandecostascontriController (gridcostasAction, gcostasAction, eliminacostaAction, autocompletarAction)
  // SP: [Coactivo].[sp_MCostas], Rentas.sp_Costas

  /**
   * Consulta la bandeja de costas del contribuyente (@msquery=9)
   * Legacy: consultabandejaAction
   */
  async consultarBandejaCostas(codigo: string): Promise<{ success: boolean; data?: any[]; message?: string }> {
    try {
      const result = await this.db.executeProcedure('[Coactivo].[sp_MCostas]', {
        msquery: 9,
        codigo,
      });
      const rows: any[] = result.recordset ?? [];
      this.logger.log(`[consultarBandejaCostas] codigo="${codigo}" returned ${rows.length} rows. First row: ${rows[0] ? JSON.stringify(rows[0]) : 'NONE'}`);
      const data = rows.map((r) => {
        const v = Array.isArray(r) ? r : Object.values(r);
        return {
          idrecibo: String(r.idrecibo ?? v[0] ?? '').trim(),
          expediente: String(r.num_docu ?? r.expediente ?? v[2] ?? '').trim(),
          monto: String(r.total ?? r.monto ?? v[3] ?? '0.00').trim(),
          estadocosta: String(r.estadocosta ?? v[4] ?? '').trim(),
          estadogasto: String(r.estadogasto ?? v[5] ?? '').trim(),
          periodo: String(r.periodo ?? v[6] ?? '').trim(),
        };
      });
      return { success: true, data };
    } catch (error) {
      this.logger.error('Error al consultar bandeja costas:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al consultar bandeja de costas.' };
    }
  }

  /**
   * Lista las costas asociadas a un código/expediente.
   * @msquery=2 → filas de costas
   */
  async listarCostas(codigo: string, expediente: string): Promise<{ success: boolean; data?: any[]; message?: string }> {
    try {
      const cleanCodigo = (codigo || '').trim();
      const cleanExp = (expediente || '').trim();
      this.logger.log(`[listarCostas] calling sp_MCostas @msquery=2 with codigo="${cleanCodigo}", num_docu="${cleanExp}"`);

      let result = await this.db.executeProcedure('[Coactivo].[sp_MCostas]', {
        msquery: 2,
        codigo: cleanCodigo,
        num_docu: cleanExp,
      });
      let rows: any[] = result.recordset ?? [];

      // Si sp_MCostas msquery=2 no retorna filas (por diferencias de padding en num_docu o por el join de uit/concepto),
      // consultamos directamente Coactivo.MCostas para no dejar al usuario sin sus registros
      if (rows.length === 0) {
        this.logger.log(`[listarCostas] sp_MCostas msquery=2 returned 0 rows. Intentando consulta directa de seguridad...`);
        const fallbackRes = await this.db.query<any>(
          `SELECT r.idcosta, r.idrecibo, r.codigo, r.anno, r.cod_pred, r.anexo, r.sub_anexo, r.tipo_docu, 
                  r.num_docu, r.tipo, r.tipo_rec, r.periodo, r.imp_reaj, r.fact_reaj,
                  t1.valor_uit, r.fact_mora, r.mora, r.costo_emis, dbo.trim(r.observacion) as observacion, 
                  r.estado, r.ubica, r.fec_venc, r.fec_pago, r.num_ingr, r.operador, r.estacion, r.fech_ing,
                  ISNULL(r.tipo_obligacion,'') as tipo_obligacion,
                  ISNULL(t.concepto, '') as concepto
           FROM Coactivo.MCostas r WITH(NOLOCK)
           LEFT JOIN Calculo.TblvalUIT t1 WITH(NOLOCK) on r.anno = t1.anno
           LEFT JOIN caja.Tipo_Ingresos_det t WITH(NOLOCK) on r.tipo=t.tipo_rec and r.tipo_rec=t.tipo
           WHERE r.codigo = @codigo 
             AND (LTRIM(RTRIM(r.num_docu)) = @expediente OR @expediente = '')
             AND ISNULL(r.nestado, 1) <> 2`,
          { codigo: cleanCodigo, expediente: cleanExp },
        );
        rows = fallbackRes.recordset ?? [];
        this.logger.log(`[listarCostas] consulta directa retornó ${rows.length} filas`);
      }

      // Filtramos en memoria: en MCostas, estado='0' es PENDIENTE (activa por cobrar). Excluimos únicamente anuladas (nestado == 2)
      const activeRows = rows.filter((r) => {
        const nest = String(r.nestado ?? r.NESTADO ?? '1').trim();
        return nest !== '2';
      });

      this.logger.log(`[listarCostas] total rows activas a mapear: ${activeRows.length}. (de un total de ${rows.length})`);
      if (activeRows[0]) {
        this.logger.log(`[listarCostas] sample row 0: ${JSON.stringify(activeRows[0])}`);
      }

      const getRowVal = (r: any, keys: string[], idx?: number): string => {
        if (!r) return '';
        for (const k of keys) {
          if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') {
            return String(r[k]).trim();
          }
        }
        if (idx !== undefined) {
          const vals = Array.isArray(r) ? r : Object.values(r);
          if (vals[idx] !== undefined && vals[idx] !== null) {
            return String(vals[idx]).trim();
          }
        }
        return '';
      };

      const data = activeRows.map((r) => {
        const conceptoVal = getRowVal(r, ['conceptos', 'concepto', 'descripcion', 'des_tipo', 'des_concepto', 'concepto_desc'], 28)
          || getRowVal(r, [], 2);
        return {
          idcosta: getRowVal(r, ['idcosta', 'id_costa'], 0),
          idrecibo: getRowVal(r, ['idrecibo', 'id_recibo'], 1),
          conceptos: conceptoVal,
          monto: getRowVal(r, ['imp_reaj', 'monto', 'total', 'imp_insol'], 12),
          cantidad: getRowVal(r, ['fact_reaj', 'cantidad'], 13),
          uit1: getRowVal(r, ['valor_uit', 'imp_insol', 'uit', 'uit1'], 14),
          tipo: getRowVal(r, ['tipo'], 9),
          subtipo: getRowVal(r, ['tipo_rec', 'subtipo'], 10),
          observacion: getRowVal(r, ['observacion'], 18),
          expediente: getRowVal(r, ['expediente', 'num_docu'], 2),
          anno: getRowVal(r, ['anno', 'anio'], 3),
          periodo: getRowVal(r, ['periodo'], 6),
        };
      });
      return { success: true, data };
    } catch (error) {
      this.logger.error('Error al listar costas:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al listar costas.' };
    }
  }

  /**
   * Graba (insert @msquery=1 o update @msquery=3) una costa.
   * Legacy: gcostasAction
   */
  async grabarCosta(dto: {
    idcosta: string; idrecibo: string; expediente: string; codigo: string;
    anno: string; periodo: string; observacion: string;
    tipo: string; subtipo: string; cantidad: string; monto: string;
  }, usuario: string, estacion: string): Promise<{ success: boolean; message: string }> {
    try {
      const msquery = dto.idcosta ? 3 : 1;
      const cantNum = parseFloat(dto.cantidad) || 1;
      const montoNum = parseFloat(dto.monto) || 0;
      const totalNum = montoNum * cantNum;

      this.logger.log(`[grabarCosta] calling sp_MCostas @msquery=${msquery} with dto=${JSON.stringify(dto)}`);
      const result = await this.db.executeProcedure('[Coactivo].[sp_MCostas]', {
        msquery,
        idcosta: dto.idcosta ? parseInt(dto.idcosta, 10) : 0,
        idrecibo: dto.idrecibo ? parseInt(dto.idrecibo, 10) : 0,
        num_docu: dto.expediente || '',
        codigo: dto.codigo,
        anno: dto.anno || new Date().getFullYear().toString(),
        periodo: dto.periodo || '01',
        observacion: dto.observacion,
        tipo: dto.tipo,
        tipo_rec: dto.subtipo,
        imp_insol: totalNum,
        fact_reaj: cantNum,
        imp_reaj: totalNum,
        operador: usuario,
        estacion,
      });
      const rows = result.recordset ?? [];
      this.logger.log(`[grabarCosta] result rows: ${JSON.stringify(rows)}`);
      const firstRow = rows[0] as Record<string, any> | undefined;
      const msg = firstRow
        ? (firstRow.msg ?? Object.values(firstRow)[0] ?? 'Se grabó correctamente.')
        : 'Se grabó correctamente.';
      return { success: true, message: String(msg) };
    } catch (error) {
      this.logger.error('Error al grabar costa:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al grabar la costa.' };
    }
  }

  /**
   * Elimina costas seleccionadas.
   * Legacy: eliminacostaAction → @msquery=4
   */
  async eliminarCostas(items: { idcosta: string }[], usuario: string, estacion: string): Promise<{ success: boolean; message: string }> {
    try {
      this.logger.log(`[eliminarCostas] items=${JSON.stringify(items)}`);
      for (const item of items) {
        const idInt = parseInt(item.idcosta, 10) || 0;
        this.logger.log(`[eliminarCostas] ejecutando sp_MCostas msquery=4 para idcosta=${idInt}`);
        await this.db.executeProcedure('[Coactivo].[sp_MCostas]', {
          msquery: 4,
          idcosta: idInt,
          operador: usuario,
          estacion,
        });

        // Aseguramos que quede desactivada a nivel de estado en caso el SP dependa de @@ROWCOUNT de caja.mrecibos
        await this.db.query(
          `UPDATE Coactivo.MCostas 
           SET ESTADO = '0', nestado = 2, estacion = @estacion, operador = @operador  
           WHERE idcosta = @idcosta`,
          { idcosta: idInt, operador: usuario, estacion },
        );
      }
      return { success: true, message: 'Se eliminaron correctamente.' };
    } catch (error) {
      this.logger.error('Error al eliminar costas:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al eliminar costas.' };
    }
  }

  /**
   * Autocompleta conceptos de costas.
   * Legacy: autocompletarAction → Rentas.sp_Costas @msquery=3
   */
  async autocompletarConceptoCostas(termino: string): Promise<{ success: boolean; data?: any[]; message?: string }> {
    try {
      const result = await this.db.executeProcedure('Rentas.sp_Costas', {
        msquery: 3,
        variable: termino.trim(),
      });
      const rows: any[] = result.recordset ?? [];
      const data = rows.map((r) => {
        const vals = Array.isArray(r) ? r : Object.values(r);
        const id = String(r.id ?? r.tipo ?? r.codigo ?? vals[0] ?? '').trim();
        const desc = String(r.concepto ?? r.descripcion ?? r.nombre ?? vals[1] ?? id).trim();
        const measure = String(r.medida ?? r.subtipo ?? vals[2] ?? '').trim();
        const monto = String(r.monto ?? r.precio ?? vals[4] ?? vals[3] ?? '0').trim();
        return {
          id,
          name: `${id}|${desc}|${measure}|${monto}`,
          measure,
        };
      });
      return { success: true, data };
    } catch (error) {
      this.logger.error('Error en autocompletar conceptos costas:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error en autocompletar.' };
    }
  }

  /**
   * Obtiene datos del contribuyente para el header del modal de Costas.
   * Usa Rentas.sp_rentasmain @buscar=3 y Rentas.sp_Mcontribuyente @busc=4
   */
  async obtenerDatosContribuyenteCostas(codigo: string, numDocu: string): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      const cleanCodigo = (codigo || '').trim();
      this.logger.log(`[datosContribuyenteCostas] cleanCodigo="${cleanCodigo}"`);
      if (!cleanCodigo) {
        return { success: true, data: null };
      }

      // Estrategia 1: Rentas.sp_rentasmain @buscar=3 (retorna codigo, nombres, num_doc, direccion)
      try {
        const resMain = await this.db.executeProcedure<any>('Rentas.sp_rentasmain', {
          buscar: 3,
          codigo: cleanCodigo,
        });
        const rowsMain = resMain.recordset ?? [];
        if (rowsMain.length > 0) {
          const r = rowsMain[0];
          const v = Object.values(r).map((x) => String(x ?? '').trim());
          const nombres = String(r.nombres ?? v[1] ?? '').trim();
          const numDoc = String(r.num_doc ?? r.num_docu ?? v[2] ?? '').trim();
          const dir = String(r.direccion ?? r.Dir_Fisca ?? v[3] ?? '').trim();

          this.logger.log(`[datosContribuyenteCostas] sp_rentasmain found: numDoc="${numDoc}", dir="${dir}"`);
          if (numDoc || dir) {
            return {
              success: true,
              data: {
                nombres,
                num_docu: numDoc,
                Dir_Fisca: dir,
              },
            };
          }
        }
      } catch (errMain) {
        this.logger.warn(`[datosContribuyenteCostas] sp_rentasmain falló: ${errMain}`);
      }

      // Estrategia 2: Rentas.sp_Mcontribuyente @busc=4
      try {
        const resContri = await this.db.executeProcedure<any>('Rentas.sp_Mcontribuyente', {
          busc: 4,
          codigo: cleanCodigo,
        });
        const rowsContri = resContri.recordset ?? [];
        if (rowsContri.length > 0) {
          const r = rowsContri[0];
          const v = Object.values(r).map((x) => String(x ?? '').trim());
          const numDoc = String(r.num_doc ?? r.num_docu ?? v[3] ?? '').trim();
          const nombres = [v[4], v[5], v[6]].filter(Boolean).join(' ') || String(r.nombres ?? '');
          const dir = String(r.DireFis ?? r.Dir_Fisca ?? r.direccion ?? '').trim();

          this.logger.log(`[datosContribuyenteCostas] sp_Mcontribuyente @busc=4 found: numDoc="${numDoc}", dir="${dir}"`);
          return {
            success: true,
            data: {
              nombres,
              num_docu: numDoc,
              Dir_Fisca: dir,
            },
          };
        }
      } catch (errContri) {
        this.logger.warn(`[datosContribuyenteCostas] sp_Mcontribuyente @busc=4 falló: ${errContri}`);
      }

      return { success: true, data: null };
    } catch (error) {
      this.logger.error('Error al obtener datos contribuyente costas:', error);
      return { success: false, message: error instanceof Error ? error.message : 'Error al obtener datos.' };
    }
  }


}

