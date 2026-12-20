import { randomUUID } from 'node:crypto';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { type Observable, tap } from 'rxjs';
import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

interface RequestWithContext extends Request {
  requestId?: string;
  user?: AuthenticatedUser;
}

function sanitizePath(rawUrl: string | undefined): string {
  if (!rawUrl) {
    return '/';
  }
  const queryStart = rawUrl.indexOf('?');
  return queryStart >= 0 ? rawUrl.slice(0, queryStart) : rawUrl;
}

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<RequestWithContext>();
    const res = http.getResponse<Response>();

    const incomingId = req.header('x-request-id');
    const requestId =
      incomingId && /^[\w.-]{1,128}$/.test(incomingId) ? incomingId : randomUUID();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const safePath = sanitizePath(req.originalUrl ?? req.url);
    const startedAt = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Date.now() - startedAt;
          this.logger.log(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'info',
              message: 'Request completed',
              requestId,
              method: req.method,
              path: safePath,
              statusCode: res.statusCode,
              durationMs,
              userId: req.user?.id ?? null,
              role: req.user?.role ?? null,
            }),
          );
        },
        error: (err: unknown) => {
          const durationMs = Date.now() - startedAt;
          const statusCode =
            typeof err === 'object' &&
              err !== null &&
              'getStatus' in err &&
              typeof err.getStatus === 'function'
              ? (err.getStatus() as number)
              : 500;

          const logPayload = JSON.stringify({
            timestamp: new Date().toISOString(),
            level: statusCode >= 500 ? 'error' : 'warn',
            message: 'Request failed',
            requestId,
            method: req.method,
            path: safePath,
            statusCode,
            durationMs,
            userId: req.user?.id ?? null,
          });

          if (statusCode >= 500) {
            this.logger.error(logPayload);
          } else {
            this.logger.warn(logPayload);
          }
        },
      }),
    );
  }
}
