import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { MultasAdministrativasController } from './multas-administrativas.controller';
import { MultasAdministrativasService } from './multas-administrativas.service';

@Module({
  imports: [DatabaseModule],
  controllers: [MultasAdministrativasController],
  providers: [MultasAdministrativasService],
  exports: [MultasAdministrativasService],
})
export class MultasAdministrativasModule {}
