import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, LessThan } from 'typeorm';
import { Order, OrderStatus, Outbox } from '../../../database/entities';
import { EventPublisherService } from '../../../events/event-publisher.service';
import { EventType } from '../../../events/event-envelope.interface';
import {
    OrderNotFoundException,
    OptimisticLockException,
    InvalidTransitionException,
} from '../../../common/exceptions';

interface PaginationCursor {
    createdAt: string;
    id: string;
}

@Injectable()
export class OrdersService {
    constructor(
        @InjectRepository(Order)
        private readonly orderRepository: Repository<Order>,
        @InjectRepository(Outbox)
        private readonly outboxRepository: Repository<Outbox>,
        private readonly dataSource: DataSource,
        private readonly eventPublisher: EventPublisherService,
    ) { }

    async createOrder(tenantId: string): Promise<Order> {
        const order = this.orderRepository.create({
            tenantId,
            status: OrderStatus.DRAFT,
            version: 1,
        });

        const savedOrder = await this.orderRepository.save(order);

        // Publish event
        await this.eventPublisher.publish(EventType.ORDERS_CREATED, tenantId, {
            orderId: savedOrder.id,
            status: savedOrder.status,
            version: savedOrder.version,
            createdAt: savedOrder.createdAt.toISOString(),
        });

        return savedOrder;
    }

    async confirmOrder(
        orderId: string,
        tenantId: string,
        expectedVersion: number,
        totalCents: number,
    ): Promise<Order> {
        const order = await this.orderRepository.findOne({
            where: { id: orderId, tenantId },
        });

        if (!order) {
            throw new OrderNotFoundException(orderId);
        }

        // Optimistic lock check
        if (order.version !== expectedVersion) {
            throw new OptimisticLockException(orderId, expectedVersion, order.version);
        }

        // Status transition check
        if (order.status !== OrderStatus.DRAFT) {
            throw new InvalidTransitionException(
                orderId,
                order.status,
                OrderStatus.CONFIRMED,
            );
        }

        // Update order
        order.status = OrderStatus.CONFIRMED;
        order.totalCents = totalCents;
        order.version += 1;

        const updatedOrder = await this.orderRepository.save(order);

        // Publish event
        await this.eventPublisher.publish(EventType.ORDERS_CONFIRMED, tenantId, {
            orderId: updatedOrder.id,
            status: updatedOrder.status,
            version: updatedOrder.version,
            totalCents: updatedOrder.totalCents,
            updatedAt: updatedOrder.updatedAt.toISOString(),
        });

        return updatedOrder;
    }

    async closeOrder(orderId: string, tenantId: string): Promise<Order> {
        return await this.dataSource.transaction(async (manager) => {
            const order = await manager.findOne(Order, {
                where: { id: orderId, tenantId },
            });

            if (!order) {
                throw new OrderNotFoundException(orderId);
            }

            // Status transition check
            if (order.status !== OrderStatus.CONFIRMED) {
                throw new InvalidTransitionException(
                    orderId,
                    order.status,
                    OrderStatus.CLOSED,
                );
            }

            // Update order
            order.status = OrderStatus.CLOSED;
            order.version += 1;

            const updatedOrder = await manager.save(Order, order);

            // Create outbox entry in same transaction
            const outboxEntry = manager.create(Outbox, {
                eventType: EventType.ORDERS_CLOSED,
                orderId: updatedOrder.id,
                tenantId: updatedOrder.tenantId,
                payload: {
                    orderId: updatedOrder.id,
                    tenantId: updatedOrder.tenantId,
                    totalCents: updatedOrder.totalCents,
                    closedAt: updatedOrder.updatedAt.toISOString(),
                },
                publishedAt: null,
            });

            await manager.save(Outbox, outboxEntry);

            // Publish event (after transaction commits)
            await this.eventPublisher.publish(EventType.ORDERS_CLOSED, tenantId, {
                orderId: updatedOrder.id,
                status: updatedOrder.status,
                version: updatedOrder.version,
                totalCents: updatedOrder.totalCents,
                closedAt: updatedOrder.updatedAt.toISOString(),
            });

            return updatedOrder;
        });
    }

    async listOrders(
        tenantId: string,
        limit: number = 20,
        cursor?: string,
    ): Promise<{ items: Order[]; nextCursor?: string }> {
        const maxLimit = Math.min(limit, 100);
        let query = this.orderRepository
            .createQueryBuilder('order')
            .where('order.tenant_id = :tenantId', { tenantId })
            .orderBy('order.created_at', 'DESC')
            .addOrderBy('order.id', 'DESC')
            .take(maxLimit + 1); // Fetch one extra to check if there's a next page

        if (cursor) {
            const decodedCursor = this.decodeCursor(cursor);
            query = query.andWhere(
                '(order.created_at < :createdAt OR (order.created_at = :createdAt AND order.id < :id))',
                {
                    createdAt: decodedCursor.createdAt,
                    id: decodedCursor.id,
                },
            );
        }

        const orders = await query.getMany();
        const hasMore = orders.length > maxLimit;
        const items = hasMore ? orders.slice(0, maxLimit) : orders;

        let nextCursor: string | undefined;
        if (hasMore) {
            const lastItem = items[items.length - 1];
            nextCursor = this.encodeCursor({
                createdAt: lastItem.createdAt.toISOString(),
                id: lastItem.id,
            });
        }

        return { items, nextCursor };
    }

    private encodeCursor(cursor: PaginationCursor): string {
        return Buffer.from(JSON.stringify(cursor)).toString('base64');
    }

    private decodeCursor(cursor: string): PaginationCursor {
        return JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
    }
}
