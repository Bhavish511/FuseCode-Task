import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order, Outbox } from '../../database/entities';
import { OrdersController } from './orders.controller';
import { OrdersService } from './services/orders.service';
import { IdempotencyService } from './services/idempotency.service';
import { EventsModule } from '../../events/events.module';

@Module({
    imports: [TypeOrmModule.forFeature([Order, Outbox]), EventsModule],
    controllers: [OrdersController],
    providers: [OrdersService, IdempotencyService],
})
export class OrdersModule { }
