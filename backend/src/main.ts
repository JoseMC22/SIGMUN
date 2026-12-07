import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser = require('cookie-parser');
import { json } from 'express';
import { AppModule } from './app.module';
import { MemoryResetService } from './utils/memory-reset.service';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const isProduction = process.env.NODE_ENV === 'production';

  // Payloads grandes: p.ej. "Generar Liquidación" con cientos/miles de
  // recibos seleccionados (JSON de detalles). Default de Express = 100kb.
  app.use(json({ limit: '10mb' }));

  // Prefijo global para todos los endpoints
  app.setGlobalPrefix('api');

  // Habilitar cookie-parser para manejar JWT en HttpOnly cookies
  app.use(cookieParser());

  // Limpiar todas las variables de memoria antes de iniciar la carga de datos
  const memoryReset = app.get(MemoryResetService);
  await memoryReset.resetAll();

  if (isProduction) {
    app.set('trust proxy', 1);
    app.use((req, res, next) => {
      const forwardedProto = req.headers['x-forwarded-proto'];
      if (req.secure || forwardedProto === 'https') {
        return next();
      }
      const host = req.headers.host;
      if (host) {
        return res.redirect(`https://${host}${req.url}`);
      }
      return next();
    });
  }

  // Habilitar CORS para permitir peticiones desde el frontend Next.js
  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';
  //console.log(`Using FRONTEND_URL=${frontendUrl}`);

  // In development allow local LAN host commonly used for testing HMR from other machines
  const devAllowedHost =
    process.env.DEV_ALLOWED_ORIGIN ?? 'http://192.168.3.244:3000';
  const corsOrigin =
    process.env.NODE_ENV === 'production'
      ? frontendUrl
      : [frontendUrl, devAllowedHost];

  app.enableCors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);

  console.log(
    `🚀 Servidor SIGMUN corriendo en: ${isProduction ? `https://localhost:${port}/api` : `http://localhost:${port}/api`}`,
  );
}
bootstrap();
