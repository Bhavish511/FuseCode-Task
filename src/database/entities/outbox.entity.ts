import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    Index,
} from 'typeorm';

@Entity('outbox')
@Index(['orderId'])
export class Outbox {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'event_type', type: 'text' })
    eventType: string;

    @Column({ name: 'order_id', type: 'uuid' })
    orderId: string;

    @Column({ name: 'tenant_id', type: 'text' })
    tenantId: string;

    @Column({ type: 'jsonb' })
    payload: Record<string, any>;

    @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
    publishedAt: Date | null;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;
}
