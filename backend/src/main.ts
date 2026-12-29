import 'reflect-metadata';
import './config/environment.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { ApiErrorFilter } from './api-error.filter.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('json', { limit: '2mb' });
  // Worker file uploads (.blend, video).
  app.useBodyParser('raw', { limit: '200mb', type: 'application/octet-stream' });
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new ApiErrorFilter());
  app.enableShutdownHooks();

  // This API is a single-user companion to the local editor, not a public server.
  const allowedOrigins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]);
  app.use((request: Request, response: Response, next: NextFunction) => {
    const { origin, host } = request.headers;
    const allowedHosts = new Set([
      'localhost:4175',
      '127.0.0.1:4175',
      'localhost:5173',
      '127.0.0.1:5173',
      'localhost:4173',
      '127.0.0.1:4173',
    ]);
    if (!allowedHosts.has(host ?? '') || (origin && !allowedOrigins.has(origin))) {
      response.status(403).json({ message: 'Only the local studio may access this API.' });
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  await app.listen(4175, '127.0.0.1');
  console.log('Library API: http://127.0.0.1:4175/api/library/status');
}

void bootstrap().catch(() => {
  console.error('Library API could not start. Check whether port 4175 is already in use.');
  process.exitCode = 1;
});
