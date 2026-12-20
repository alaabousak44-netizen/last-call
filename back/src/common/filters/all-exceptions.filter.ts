import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { resolveRequestId } from '../interceptors/request-logging.interceptor.js';
import { normalizeMethod, normalizeRoute } from '../../metrics/metrics.service.js';

interface RequestWithMeta extends Request {
  requestId?: string;
}

function sanitizePath(rawUrl: string | undefined): string {
  if (!rawUrl) {
    return '/';
  }
  const queryStart = rawUrl.indexOf('?');
  return queryStart >= 0 ? rawUrl.slice(0, queryStart) : rawUrl;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);
  private readonly service = 'lastcall-backend';
  private readonly environment = process.env.NODE_ENV ?? 'development';

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithMeta>();

    const incomingHeader =
      typeof request.headers['x-request-id'] === 'string'
        ? request.headers['x-request-id']
        : undefined;
    const requestId = request.requestId ?? resolveRequestId(incomingHeader);
    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);

    const timestamp = new Date().toISOString();
    const path = sanitizePath(request.originalUrl ?? request.url);
    const method = normalizeMethod(request.method);

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const route = normalizeRoute(request, status);
      const exceptionResponse = exception.getResponse();

      let message: string | string[] = exception.message;
      let errorName = exception.name;

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const body = exceptionResponse as { message?: string | string[]; error?: string };
        if (body.message !== undefined) {
          message = body.message;
        }
        if (body.error !== undefined) {
          errorName = body.error;
        }
      }

      if (status >= 500) {
        this.logger.error('HTTP server exception', {
          service: this.service,
          environment: this.environment,
          statusCode: status,
          route,
          method,
          requestId,
          error: errorName,
        });
      } else if (status === 401 || status === 403 || status === 429) {
        this.logger.warn('Access or rate-limit rejection', {
          service: this.service,
          environment: this.environment,
          statusCode: status,
          route,
          method,
          requestId,
          error: errorName,
        });
      }

      response.status(status).json({
        statusCode: status,
        error: errorName,
        message,
        timestamp,
        path,
        requestId,
      });
      return;
    }

    const route = normalizeRoute(request, HttpStatus.INTERNAL_SERVER_ERROR);
    this.logger.error('Unhandled application error', {
      service: this.service,
      environment: this.environment,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      route,
      method,
      requestId,
      errorName: exception instanceof Error ? exception.name : 'UnknownError',
      stack: exception instanceof Error ? exception.stack : undefined,
    });

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred. Please try again later.',
      timestamp,
      path,
      requestId,
    });
  }
}
