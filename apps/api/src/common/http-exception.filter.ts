import {
  ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const requestId = (req.headers['x-request-id'] as string | undefined) ?? randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null && 'message' in body) {
        message = (body as { message: string | string[] }).message;
      } else {
        message = exception.message;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        message = 'A record with this unique value already exists.';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = 'Requested record was not found.';
      } else {
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Database request failed.';
      }
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      ((exception as { type?: string }).type === 'request.aborted' ||
        (exception as { code?: string }).code === 'ECONNABORTED')
    ) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Request aborted by client.';
    } else if (exception instanceof Error) {
      this.logger.error(
        `[${requestId}] ${req.method} ${req.url} -> ${exception.message}`,
        exception.stack,
      );
    } else {
      this.logger.error(`[${requestId}] ${req.method} ${req.url} -> Unknown exception`);
    }

    if (status >= 500 && exception instanceof HttpException) {
      this.logger.error(`[${requestId}] ${req.method} ${req.url} -> ${status} ${JSON.stringify(message)}`);
    }

    if (res.headersSent || res.writableEnded) {
      return;
    }

    res.setHeader('x-request-id', requestId);
    res.status(status).json({
      statusCode: status,
      message,
      requestId,
      path: req.url,
      timestamp: new Date().toISOString(),
    });
  }
}
