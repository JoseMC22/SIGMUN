import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { IngresosCoactivoController } from './ingresos-coactivo.controller';
import { IngresosCoactivoService } from './ingresos-coactivo.service';

@Module({
  imports: [DatabaseModule],
  controllers: [IngresosCoactivoController],
  providers: [IngresosCoactivoService],
  exports: [IngresosCoactivoService],
})
export class IngresosCoactivoModule {}
