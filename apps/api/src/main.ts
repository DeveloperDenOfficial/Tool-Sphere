import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { GlobalExceptionFilter } from './common/http-exception.filter.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL environment variable is required to start @toolsphere/api.');
  }

  if (!process.env.TURNSTILE_SECRET_KEY?.trim()) {
    logger.warn('TURNSTILE_SECRET_KEY is not configured; Turnstile bot checks are disabled unless TURNSTILE_ENFORCE=true.');
  }
  if (process.env.ADMIN_BYPASS_MFA === 'true') {
    logger.warn('ADMIN_BYPASS_MFA=true is active; admin TOTP MFA checks are bypassed. Disable before public launch.');
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: (
      process.env.CORS_ORIGINS ??
      'https://toolsphere.app,https://www.toolsphere.app,https://admin.toolsphere.app,http://localhost:3000,http://localhost:3001'
    )
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    credentials: true,
  });
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Tool Sphere API')
      .setDescription('Central REST API for toolsphere.app')
      .setVersion('1.0.0')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  logger.log(`Tool Sphere API listening on port ${port}`);
}

void bootstrap();
