import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    UpdateDateColumn,
    Index,
} from 'typeorm';

export enum OrderStatus {
    DRAFT = 'draft',
    CONFIRMED = 'confirmed',
    CLOSED = 'closed',
}

@Entity('orders')
@Index(['tenantId', 'createdAt', 'id']) // For keyset pagination
export class Order {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'tenant_id', type: 'text' })
    @Index()
    tenantId: string;

    @Column({
        type: 'enum',
        enum: OrderStatus,
        default: OrderStatus.DRAFT,
    })
    status: OrderStatus;

    @Column({ type: 'int', default: 1 })
    version: number;

    @Column({ name: 'total_cents', type: 'int', nullable: true })
    totalCents: number | null;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
