import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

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

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithMeta>();

    const requestId = request.requestId ?? (request.headers['x-request-id'] as string | undefined);
    const timestamp = new Date().toISOString();
    const path = sanitizePath(request.originalUrl ?? request.url);

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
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
          statusCode: status,
          path,
          method: request.method,
          requestId,
          message,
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

    this.logger.error(
      'Unhandled application error',
      exception instanceof Error ? exception.stack : String(exception),
      {
        path,
        method: request.method,
        requestId,
      },
    );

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
