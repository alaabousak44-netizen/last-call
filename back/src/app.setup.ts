import { type INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { parseAllowedOrigins } from './common/config/security.config.js';
import { AUTH_COOKIE_NAME } from './common/constants/auth.constants.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { RequestLoggingInterceptor } from './common/interceptors/request-logging.interceptor.js';
import { createHttpMetricsMiddleware } from './metrics/metrics.middleware.js';
import { MetricsService } from './metrics/metrics.service.js';

export function configureApp(app: INestApplication): void {
  if ('useBodyParser' in app && typeof app.useBodyParser === 'function') {
    const expressApp = app as NestExpressApplication;
    expressApp.useBodyParser('json', { limit: '5mb' });
    expressApp.useBodyParser('urlencoded', { extended: true, limit: '5mb' });
  }

  app.use(cookieParser());
  app.use(createHttpMetricsMiddleware(app.get(MetricsService)));

  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'metrics'],
  });

  const allowedOrigins = parseAllowedOrigins(process.env.FRONTEND_URL);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new RequestLoggingInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('LastCall API')
    .setDescription(
      'REST API for LastCall — Local food surplus marketplace connecting Turkish food businesses with customers. All prices are stored in Turkish kuruş (1 ₺ = 100 kuruş).',
    )
    .setVersion('1.1')
    .addCookieAuth(AUTH_COOKIE_NAME, {
      type: 'apiKey',
      in: 'cookie',
      name: AUTH_COOKIE_NAME,
    })
    .addBearerAuth()
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, documentFactory, {
    swaggerOptions: {
      persistAuthorization: true,
      withCredentials: true,
    },
  });

  app.enableShutdownHooks();
}
