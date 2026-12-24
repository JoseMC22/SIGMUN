import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-redis-yet';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { MenuModule } from './menu/menu.module';
import { SeguridadModule } from './seguridad/seguridad.module';
import { ImpuestoVehicularModule } from './impuesto-vehicular/impuesto-vehicular.module';
import { FiscalizacionTributariaModule } from './fiscalizacion-tributaria/fiscalizacion-tributaria.module';
import { AlcabalaModule } from './alcabala/alcabala.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { InconsistenciaModule } from './inconsistencia/inconsistencia.module';
import { MantenimientoViasModule } from './administracion-tributaria/mantenimiento-vias/mantenimiento-vias.module';
import { DeclaracionJuradaModule } from './administracion-tributaria/declaracion-jurada/declaracion-jurada.module';
import { MaestroContribuyentesModule } from './administracion-tributaria/maestro-contribuyentes/maestro-contribuyentes.module';
import { PrediosContribuyentesModule } from './administracion-tributaria/predios-contribuyentes/predios-contribuyentes.module';
import { ConsultaPrediosModule } from './administracion-tributaria/consulta-predios/consulta-predios.module';
import { EstadoCuentaProyectadoModule } from './administracion-tributaria/estado-cuenta-proyectado/estado-cuenta-proyectado.module';
import { ReporteDeudaUsoModule } from './administracion-tributaria/reporte-deuda-uso/reporte-deuda-uso.module';
import { ReporteInafectosModule } from './administracion-tributaria/reporte-inafectos/reporte-inafectos.module';
import { ReporteIngresosCajeroModule } from './administracion-tributaria/reporte-ingresos-cajero/reporte-ingresos-cajero.module';
import { ReporteIngresosGerenciaModule } from './administracion-tributaria/reporte-ingresos-gerencia/reporte-ingresos-gerencia.module';
import { IngresosCoactivoModule } from './coactivo/ingresos-coactivo/ingresos-coactivo.module';
import { ComparaLiquidacionModule } from './administracion-tributaria/compara-liquidacion/compara-liquidacion.module';
import { ContribuyentesSinValoresModule } from './cobranza/contribuyentes-sin-valores/contribuyentes-sin-valores.module';
import { ReporteConstanciaNoAdeudoModule } from './cobranza/reporte-constancia-no-adeudo/reporte-constancia-no-adeudo.module';
import { ReporteFraccCuotasImpagasModule } from './cobranza/reporte-fracc-cuotas-impagas/reporte-fracc-cuotas-impagas.module';
import { ConsultaValoresModule } from './cobranza/consulta-valores/consulta-valores.module';
import { AnularValorModule } from './cobranza/anular-valor/anular-valor.module';
import { GenerarOpModule } from './cobranza/generar-op/generar-op.module';
import { AjusteCuentaCorrienteModule } from './cobranza/ajuste-cuenta-corriente/ajuste-cuenta-corriente.module';
import { MultaTributariaModule } from './cobranza/multa-tributaria/multa-tributaria.module';
import { MultasAdministrativasModule } from './cobranza/multas-administrativas/multas-administrativas.module';
import { CertificadoNoAdeudoModule } from './cobranza/certificado-no-adeudo/certificado-no-adeudo.module';
import { ReporteFraccDetalladoModule } from './cobranza/reporte-fracc-detallado/reporte-fracc-detallado.module';
import { ReportesModule } from './reportes-gerenciales/reportes-gerenciales.module';
import { MantenimientoUitModule } from './mantenimiento-tablas/mantenimiento-uit/mantenimiento-uit.module';
import { ValoresUnitariosModule } from './mantenimiento-tablas/valores-unitarios/valores-unitarios.module';
import { ObrasComplementariasModule } from './mantenimiento-tablas/obras-complementarias/obras-complementarias.module';
import { ConvenioEstadoModule } from './mantenimiento-tablas/mantenimiento-estado-convenios/convenio-estado.module';
import { OrdenanzasModule } from './mantenimiento-tablas/ordenanzas/ordenanzas.module';
import { PapeletaTransitoModule } from './papeleta-transito/papeleta-transito.module';
import { AsesoriaLegalModule } from './asesoria-legal/asesoria-legal.module';
import { MantenimientoIngresosModule } from './tesoreria/mantenimiento-ingresos/mantenimiento-ingresos.module';
import { CuadreCajaModule } from './tesoreria/cuadre-caja/cuadre-caja.module';
import { ReportePagosModule } from './tesoreria/reporte-pagos/reporte-pagos.module';
import { StorageModule } from './storage/storage.module';
import { MemoryResetService } from './utils/memory-reset.service';

@Module({
  imports: [
    // Carga las variables de entorno
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // Configuración de Caché (Redis si está disponible, sino memoria)
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const redisUrl = config.get<string>('REDIS_URL');
        if (redisUrl) {
          return {
            store: await redisStore({
              url: redisUrl,
              ttl: 28800000, // 8 horas por defecto
            }),
          };
        }
        // Fallback a memoria si no hay Redis
        return {
          ttl: 28800000,
        };
      },
    }),
    // Módulo global de base de datos
    DatabaseModule,
    // Módulo de autenticación
    AuthModule,
    // Módulo de menú dinámico
    MenuModule,
    // Módulo de seguridad
    SeguridadModule,
    // Módulo de administración tributaria - mantenimiento de vías
    MantenimientoViasModule,
    // Módulo de administración tributaria - declaración jurada
    DeclaracionJuradaModule,
    // Módulo de administración tributaria - maestro de contribuyentes
    MaestroContribuyentesModule,
    // Módulo de administración tributaria - predios por contribuyente
    PrediosContribuyentesModule,
    // Módulo de administración tributaria - consulta de predios
    ConsultaPrediosModule,
    // Módulo de administración tributaria - estado de cuenta proyectado (búsqueda)
    EstadoCuentaProyectadoModule,
    // Módulo de administración tributaria - reporte de deuda por uso
    ReporteDeudaUsoModule,
    // Módulo de administración tributaria - reporte de inafectos
    ReporteInafectosModule,
    // Módulo de administración tributaria - reporte de ingresos por cajero
    ReporteIngresosCajeroModule,
    // Módulo de administración tributaria - reporte de ingresos por gerencia
    ReporteIngresosGerenciaModule,
    // Módulo de administración tributaria - reporte de ingresos por coactivo
    IngresosCoactivoModule,
    // Módulo de administración tributaria - comparativo de liquidaciones
    ComparaLiquidacionModule,
    // Módulo de cobranza - contribuyentes sin valores tributarios
    ContribuyentesSinValoresModule,
    // Módulo de cobranza - reporte de constancias de no adeudo
    ReporteConstanciaNoAdeudoModule,
    // Módulo de cobranza - reporte de fraccionamientos con cuotas impagadas
    ReporteFraccCuotasImpagasModule,
    // Módulo de cobranza - reporte de fraccionamientos detallado (legacy fraccionamientos/index)
    ReporteFraccDetalladoModule,
    // Módulo de cobranza - consulta de valores
    ConsultaValoresModule,
    // Módulo de cobranza - anular valor (fase 1: solo listado)
    AnularValorModule,
    // Módulo de cobranza - generar orden de pago (proyección de estado de cuenta)
    GenerarOpModule,
    // Módulo de cobranza - ajuste de cuenta corriente (tipos de doc de sustento)
    AjusteCuentaCorrienteModule,
    // Módulo de cobranza - multas tributarias (busqueda, alta, edicion, baja)
    MultaTributariaModule,
    // Módulo de cobranza - multas administrativas (índice de contribuyentes)
    MultasAdministrativasModule,
    // Módulo de cobranza - certificado de no adeudo (fase 1: busqueda de contribuyentes)
    CertificadoNoAdeudoModule,
    // Módulo de reportes gerenciales
    ReportesModule,
    // Módulo de impuestos vehicular
    ImpuestoVehicularModule,
    // Módulo de fiscalización tributaria
    FiscalizacionTributariaModule,
    // Módulo de alcabala
    AlcabalaModule,
    // Módulo de notificaciones
    NotificacionesModule,
    // Módulo de inconsistencia de predios (scaffold inicial)
    InconsistenciaModule,
    // Módulo de mantenimiento de tablas - UIT
    MantenimientoUitModule,
    // Módulo de mantenimiento de tablas - valores unitarios (Calculo.Tblvaluni)
    ValoresUnitariosModule,
    // Módulo de mantenimiento de tablas - obras complementarias (Calculo.TblInstala)
    ObrasComplementariasModule,
    // Módulo de mantenimiento - estados de convenio
    ConvenioEstadoModule,
    // Módulo de mantenimiento de tablas - ordenanzas de caja (listado)
    OrdenanzasModule,
    // Módulo de papeleta tránsito
    PapeletaTransitoModule,
    // Módulo de Asesoría Legal
    AsesoriaLegalModule,
    // Módulo de tesorería - mantenimiento de ingresos (clasificador)
    MantenimientoIngresosModule,
    // Módulo de tesorería - cuadre de caja
    CuadreCajaModule,
    // Módulo de tesorería - reporte de pagos (parte diario)
    ReportePagosModule,
    // Módulo de Almacenamiento (NAS / Archivos)
    StorageModule,
  ],
  controllers: [AppController],
  providers: [AppService, MemoryResetService],
})
export class AppModule {}
