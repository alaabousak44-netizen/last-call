import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  type MetricsService,
  isMetricsPath,
  normalizeMethod,
  normalizeRoute,
} from './metrics.service.js';

export function createHttpMetricsMiddleware(metricsService: MetricsService): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (isMetricsPath(req.originalUrl ?? req.url)) {
      next();
      return;
    }

    const method = normalizeMethod(req.method);
    const startNs = process.hrtime.bigint();
    let completed = false;

    metricsService.incrementInProgress(method);

    const finalize = (aborted: boolean): void => {
      if (completed) {
        return;
      }
      completed = true;
      res.removeListener('finish', onFinish);
      res.removeListener('close', onClose);

      metricsService.decrementInProgress(method);

      const durationSeconds = Number(process.hrtime.bigint() - startNs) / 1e9;
      const statusCode = aborted && !res.writableEnded ? 499 : res.statusCode;
      const route = normalizeRoute(req, statusCode);
      metricsService.recordHttpRequest(method, route, statusCode, durationSeconds);
    };

    const onFinish = (): void => finalize(false);
    const onClose = (): void => finalize(true);

    res.once('finish', onFinish);
    res.once('close', onClose);

    next();
  };
}
