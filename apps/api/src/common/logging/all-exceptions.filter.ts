import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const rawResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    const message =
      typeof rawResponse === 'string'
        ? rawResponse
        : rawResponse &&
            typeof rawResponse === 'object' &&
            'message' in rawResponse
          ? Array.isArray((rawResponse as { message: unknown }).message)
            ? String((rawResponse as { message: unknown[] }).message[0])
            : String((rawResponse as { message: unknown }).message)
          : status >= 500
            ? 'Internal server error.'
            : 'Request failed.';

    if (status >= 500 && process.env.NODE_ENV !== 'test') {
      console.error(
        JSON.stringify({
          level: 'error',
          type: 'unhandled_exception',
          method: request.method,
          path: request.originalUrl?.split('?')[0] ?? request.url,
          statusCode: status,
          errorName: exception instanceof Error ? exception.name : 'UnknownError',
          message: exception instanceof Error ? exception.message : String(exception),
          timestamp: new Date().toISOString(),
        }),
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
    });
  }
}
