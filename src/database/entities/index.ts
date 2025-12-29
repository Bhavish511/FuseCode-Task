export enum OrderStatus {
    DRAFT = 'draft',
    CONFIRMED = 'confirmed',
    CLOSED = 'closed',
}

export { Order } from './order.entity';
export { Outbox } from './outbox.entity';
