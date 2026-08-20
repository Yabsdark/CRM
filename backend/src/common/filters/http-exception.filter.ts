import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

function exceptionMessage(body: string | object): string {
  if (typeof body === 'string') return body;
  if (body && typeof body === 'object') {
    const msg = (body as { message?: string | string[] }).message;
    if (Array.isArray(msg)) return msg.join('; ');
    if (typeof msg === 'string') return msg;
  }
  return 'Error';
}

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const isProd = process.env.NODE_ENV === 'production';
    const method = req?.method ?? '?';
    const path = req?.originalUrl ?? req?.url ?? '?';

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message = exceptionMessage(body);
      const line = `${method} ${path} ${status} ${message}`;
      if (status >= 500) {
        this.log.error(line);
      } else {
        this.log.warn(line);
      }
      res.status(status).json(body);
      return;
    }

    const err = exception as Error;
    const detail = isProd
      ? 'Error interno del servidor'
      : err?.message ?? 'Error interno';
    this.log.error(
      `${method} ${path} 500 ${detail}`,
      !isProd && err?.stack ? err.stack : undefined,
    );
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: detail,
    });
  }
}
