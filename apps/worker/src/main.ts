import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { WorkerModule } from './worker.module.js';
import './config/env.js';

async function bootstrap(): Promise<void> {
  await NestFactory.createApplicationContext(WorkerModule);
}

void bootstrap();
