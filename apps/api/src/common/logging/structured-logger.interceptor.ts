import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { tap, type Observable } from 'rxjs';

@Injectable()
export class StructuredLoggerInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const startMs = Date.now();

    return next.handle().pipe(
      tap(() => {
        if (process.env.NODE_ENV === 'test') return;
        const durationMs = Date.now() - startMs;
        console.info(
          JSON.stringify({
            level: 'info',
            type: 'http_request',
            method: req.method,
            path: req.originalUrl?.split('?')[0] ?? req.url,
            statusCode: res.statusCode,
            durationMs,
            timestamp: new Date().toISOString(),
          }),
        );
      }),
    );
  }
}
