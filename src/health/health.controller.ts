import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { Order } from '../../database/entities';
import { REDIS_CLIENT } from '../../redis/redis.module';

interface HealthCheckResponse {
    status: string;
    checks?: {
        database: string;
        redis: string;
    };
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
    constructor(
        @InjectRepository(Order)
        private readonly orderRepository: Repository<Order>,
        @Inject(REDIS_CLIENT)
        private readonly redis: Redis,
    ) { }

    @Get('liveness')
    @ApiOperation({ summary: 'Liveness probe' })
    @ApiResponse({ status: 200, description: 'Service is alive' })
    liveness(): { status: string } {
        return { status: 'ok' };
    }

    @Get('readiness')
    @ApiOperation({ summary: 'Readiness probe' })
    @ApiResponse({ status: 200, description: 'Service is ready' })
    async readiness(): Promise<HealthCheckResponse> {
        const checks = {
            database: 'down',
            redis: 'down',
        };

        try {
            await this.orderRepository.query('SELECT 1');
            checks.database = 'up';
        } catch (error) {
            // Database is down
        }

        try {
            await this.redis.ping();
            checks.redis = 'up';
        } catch (error) {
            // Redis is down
        }

        const isReady = checks.database === 'up' && checks.redis === 'up';

        return {
            status: isReady ? 'ready' : 'not_ready',
            checks,
        };
    }
}
