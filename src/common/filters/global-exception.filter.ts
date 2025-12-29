import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
    HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorResponse {
    error: {
        code: string;
        message: string;
        timestamp: string;
        path: string;
        details?: Record<string, any>;
    };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        let status = HttpStatus.INTERNAL_SERVER_ERROR;
        let errorResponse: ErrorResponse;

        if (exception instanceof HttpException) {
            status = exception.getStatus();
            const exceptionResponse = exception.getResponse();

            if (
                typeof exceptionResponse === 'object' &&
                'code' in exceptionResponse
            ) {
                // Custom exception format
                errorResponse = {
                    error: {
                        ...(exceptionResponse as any),
                        timestamp: new Date().toISOString(),
                        path: request.url,
                    },
                };
            } else {
                // Standard HTTP exception
                errorResponse = {
                    error: {
                        code: this.getErrorCode(status),
                        message:
                            typeof exceptionResponse === 'string'
                                ? exceptionResponse
                                : (exceptionResponse as any).message || 'An error occurred',
                        timestamp: new Date().toISOString(),
                        path: request.url,
                    },
                };
            }
        } else if (exception instanceof Error) {
            errorResponse = {
                error: {
                    code: 'INTERNAL_SERVER_ERROR',
                    message:
                        process.env.NODE_ENV === 'production'
                            ? 'An unexpected error occurred'
                            : exception.message,
                    timestamp: new Date().toISOString(),
                    path: request.url,
                },
            };
        } else {
            errorResponse = {
                error: {
                    code: 'UNKNOWN_ERROR',
                    message: 'An unknown error occurred',
                    timestamp: new Date().toISOString(),
                    path: request.url,
                },
            };
        }

        response.status(status).json(errorResponse);
    }

    private getErrorCode(status: number): string {
        const errorCodes: Record<number, string> = {
            400: 'BAD_REQUEST',
            401: 'UNAUTHORIZED',
            403: 'FORBIDDEN',
            404: 'NOT_FOUND',
            409: 'CONFLICT',
            422: 'UNPROCESSABLE_ENTITY',
            500: 'INTERNAL_SERVER_ERROR',
        };

        return errorCodes[status] || 'HTTP_ERROR';
    }
}
