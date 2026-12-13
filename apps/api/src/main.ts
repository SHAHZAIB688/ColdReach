import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import helmet from 'helmet';

import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/logging/all-exceptions.filter.js';
import { StructuredLoggerInterceptor } from './common/logging/structured-logger.interceptor.js';
import { env } from './config/env.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.use(helmet());
  app.use(json({ limit: '10mb' }));
  app.use(cookieParser());
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new StructuredLoggerInterceptor());
  app.setGlobalPrefix('api/v1');
  await app.listen(env.PORT);
}

void bootstrap();
