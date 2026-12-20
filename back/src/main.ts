import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { resolveTrustProxy } from './common/config/security.config.js';

async function bootstrap(): Promise<void> {
  const useJsonLogs = process.env.LOG_FORMAT !== 'pretty';

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({
      json: useJsonLogs,
      logLevels: ['log', 'warn', 'error', 'fatal'],
      redact: [
        'password',
        'passwordHash',
        'authorization',
        'cookie',
        'set-cookie',
        'token',
        'accessToken',
        'refreshToken',
        'jwtSecret',
        'secret',
        'apiKey',
        'x-api-key',
        'databaseUrl',
        'POSTGRES_PASSWORD',
        'pickupCode',
        'creditCard',
      ],
    }),
  });

  const trustProxy = resolveTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== false) {
    app.set('trust proxy', trustProxy);
  }

  configureApp(app);

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');

  const logger = new Logger('Bootstrap');
  logger.log('LastCall backend API listening', {
    port,
    trustProxy,
    healthUrl: `http://localhost:${port}/health`,
    metricsUrl: `http://localhost:${port}/metrics`,
    docsUrl: `http://localhost:${port}/api/docs`,
  });
}

await bootstrap();
