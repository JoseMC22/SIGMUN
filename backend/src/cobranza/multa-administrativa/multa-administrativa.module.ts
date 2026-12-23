import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { MultaAdministrativaController } from './multa-administrativa.controller';
import { MultaAdministrativaService } from './multa-administrativa.service';

@Module({
  imports: [DatabaseModule],
  controllers: [MultaAdministrativaController],
  providers: [MultaAdministrativaService],
  exports: [MultaAdministrativaService],
})
export class MultaAdministrativaModule {}
