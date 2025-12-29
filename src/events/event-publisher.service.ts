import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { EventEnvelope, EventType } from './event-envelope.interface';
import { getCorrelationId } from '../common/correlation/correlation.storage';

@Injectable()
export class EventPublisherService {
    private readonly logger = new Logger(EventPublisherService.name);
    private readonly serviceName: string;

    constructor(private readonly configService: ConfigService) {
        this.serviceName = this.configService.get<string>(
            'app.serviceName',
            'orders-service',
        );
    }

    async publish(
        eventType: EventType,
        tenantId: string,
        data: Record<string, any>,
    ): Promise<void> {
        const envelope: EventEnvelope = {
            id: uuidv4(),
            type: eventType,
            source: this.serviceName,
            tenantId,
            time: new Date().toISOString(),
            schemaVersion: '1',
            traceId: getCorrelationId(),
            data,
        };

        // Mock Pulsar publishing - in production, replace with actual Pulsar client
        this.logger.log(
            `[MOCK PULSAR] Publishing event: ${JSON.stringify(envelope, null, 2)}`,
        );
    }
}
