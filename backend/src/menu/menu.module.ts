import { Module, forwardRef } from '@nestjs/common';
import { MenuController } from './menu.controller';
import { MenuService } from './menu.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  // Dependencia circular con AuthModule (ver auth.module.ts); forwardRef
  // resuelve el ciclo en tiempo de inyección.
  imports: [forwardRef(() => AuthModule)],
  controllers: [MenuController],
  providers: [MenuService],
  // Exportado para que AuthModule lo consuma vía forwardRef.
  exports: [MenuService],
})
export class MenuModule {}
