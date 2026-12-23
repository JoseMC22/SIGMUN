import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MenuModule } from '../menu/menu.module';
import { UsuariosController } from './usuarios/usuarios.controller';
import { UsuariosService } from './usuarios/usuarios.service';
import { PerfilesController } from './perfiles/perfiles.controller';
import { PerfilesService } from './perfiles/perfiles.service';
import { AccesosController } from './accesos/accesos.controller';
import { AccesosService } from './accesos/accesos.service';
import { ObjectAccessModule } from './object-access/object-access.module';

@Module({
  imports: [AuthModule, MenuModule, ObjectAccessModule],
  controllers: [UsuariosController, PerfilesController, AccesosController],
  providers: [UsuariosService, PerfilesService, AccesosService],
})
export class SeguridadModule {}
