export interface EventEnvelope {
    id: string;
    type: string;
    source: string;
    tenantId: string;
    time: string;
    schemaVersion: string;
    traceId?: string;
    data: Record<string, any>;
}

export enum EventType {
    ORDERS_CREATED = 'orders.created',
    ORDERS_CONFIRMED = 'orders.confirmed',
    ORDERS_CLOSED = 'orders.closed',
}
