import { HttpException } from '@nestjs/common';

export class IdempotencyConflictException extends HttpException {
    constructor(key: string) {
        super(
            {
                code: 'IDEMPOTENCY_CONFLICT',
                message: `Request with idempotency key '${key}' has different body than original request`,
                details: { idempotencyKey: key },
            },
            409,
        );
    }
}

export class OptimisticLockException extends HttpException {
    constructor(orderId: string, expectedVersion: number, actualVersion: number) {
        super(
            {
                code: 'OPTIMISTIC_LOCK_FAILURE',
                message: `Order version mismatch. Expected ${expectedVersion}, got ${actualVersion}`,
                details: { orderId, expectedVersion, actualVersion },
            },
            409,
        );
    }
}

export class OrderNotFoundException extends HttpException {
    constructor(orderId: string) {
        super(
            {
                code: 'ORDER_NOT_FOUND',
                message: `Order with ID ${orderId} not found`,
                details: { orderId },
            },
            404,
        );
    }
}

export class InvalidTransitionException extends HttpException {
    constructor(orderId: string, currentStatus: string, targetStatus: string) {
        super(
            {
                code: 'INVALID_STATUS_TRANSITION',
                message: `Cannot transition order from ${currentStatus} to ${targetStatus}`,
                details: { orderId, currentStatus, targetStatus },
            },
            400,
        );
    }
}

export class MissingHeaderException extends HttpException {
    constructor(headerName: string) {
        super(
            {
                code: 'MISSING_REQUIRED_HEADER',
                message: `Required header '${headerName}' is missing`,
                details: { headerName },
            },
            400,
        );
    }
}
