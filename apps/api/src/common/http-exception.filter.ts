import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload =
      exception instanceof HttpException ? exception.getResponse() : null;
    const message =
      typeof payload === "string"
        ? payload
        : Array.isArray((payload as any)?.message)
          ? (payload as any).message[0]
          : ((payload as any)?.message ?? "Something went wrong");
    if (status === 500) console.error(exception);
    response.status(status).json({
      error: {
        message,
        code:
          status === 401
            ? "UNAUTHORIZED"
            : status === 404
              ? "NOT_FOUND"
              : status === 409
                ? "CONFLICT"
                : status === 400
                  ? "VALIDATION_ERROR"
                  : "INTERNAL_ERROR",
      },
    });
  }
}
