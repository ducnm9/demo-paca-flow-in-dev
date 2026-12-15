import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);
  const isProd = config.get<string>('NODE_ENV') === 'production';

  // Behind Caddy: trust one proxy hop so rate limiting sees the real client IP.
  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Providers/browsers fetch signed media links cross-origin.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  const origins = (
    config.get<string>('CORS_ORIGINS') ||
    config.get<string>('APP_BASE_URL') ||
    'http://localhost:3000'
  )
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });

  if (!isProd || config.get<string>('ENABLE_SWAGGER') === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Paca Flow Demo API')
      .setDescription('Starter API: auth, projects, media uploads')
      .setVersion('0.1.0')
      .addCookieAuth('paca_session')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  const port = process.env.API_PORT ? Number(process.env.API_PORT) : 4000;
  // Node's default 5-minute requestTimeout would cut off large video uploads
  // (STORAGE_PROVIDER=local streams them through this server).
  const server = app.getHttpServer();
  server.requestTimeout = 60 * 60 * 1000;

  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Paca Flow Demo API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
