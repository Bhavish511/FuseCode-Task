import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { REDIS_CLIENT } from '../../../redis/redis.module';
import { IdempotencyConflictException } from '../../../common/exceptions';

const IDEMPOTENCY_TTL = 3600; // 1 hour in seconds

@Injectable()
export class IdempotencyService {
    constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) { }

    private getKey(tenantId: string, idempotencyKey: string): string {
        return `idempotency:${tenantId}:${idempotencyKey}`;
    }

    private hashBody(body: any): string {
        return createHash('sha256').update(JSON.stringify(body)).digest('hex');
    }

    async check(
        tenantId: string,
        idempotencyKey: string,
        body: any,
    ): Promise<any | null> {
        const key = this.getKey(tenantId, idempotencyKey);
        const stored = await this.redis.get(key);

        if (!stored) {
            return null;
        }

        const { bodyHash, response } = JSON.parse(stored);
        const currentBodyHash = this.hashBody(body);

        if (bodyHash !== currentBodyHash) {
            throw new IdempotencyConflictException(idempotencyKey);
        }

        return response;
    }

    async store(
        tenantId: string,
        idempotencyKey: string,
        body: any,
        response: any,
    ): Promise<void> {
        const key = this.getKey(tenantId, idempotencyKey);
        const bodyHash = this.hashBody(body);

        await this.redis.setex(
            key,
            IDEMPOTENCY_TTL,
            JSON.stringify({ bodyHash, response }),
        );
    }
}
