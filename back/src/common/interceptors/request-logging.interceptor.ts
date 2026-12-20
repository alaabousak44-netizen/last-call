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
import { isMetricsPath, normalizeMethod, normalizeRoute } from '../../metrics/metrics.service.js';

interface RequestWithContext extends Request {
  requestId?: string;
}

export function resolveRequestId(incomingHeader: string | undefined): string {
  return incomingHeader && /^[\w.-]{1,128}$/.test(incomingHeader) ? incomingHeader : randomUUID();
}

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');
  private readonly service = 'lastcall-backend';
  private readonly environment = process.env.NODE_ENV ?? 'development';

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<RequestWithContext>();
    const res = http.getResponse<Response>();

    const requestId = req.requestId ?? resolveRequestId(req.header('x-request-id'));
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const rawUrl = req.originalUrl ?? req.url;
    if (isMetricsPath(rawUrl)) {
      return next.handle();
    }

    const method = normalizeMethod(req.method);
    const startedAt = process.hrtime.bigint();

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
          const statusCode = res.statusCode;
          const route = normalizeRoute(req, statusCode);

          this.logger.log('Request completed', {
            service: this.service,
            environment: this.environment,
            requestId,
            method,
            route,
            statusCode,
            durationMs,
          });
        },
        error: (err: unknown) => {
          const durationMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
          const statusCode =
            typeof err === 'object' &&
            err !== null &&
            'getStatus' in err &&
            typeof err.getStatus === 'function'
              ? (err.getStatus() as number)
              : 500;
          const route = normalizeRoute(req, statusCode);

          const meta = {
            service: this.service,
            environment: this.environment,
            requestId,
            method,
            route,
            statusCode,
            durationMs,
          };

          if (statusCode >= 500) {
            this.logger.error('Request failed', meta);
          } else {
            this.logger.warn('Request failed', meta);
          }
        },
      }),
    );
  }
}
