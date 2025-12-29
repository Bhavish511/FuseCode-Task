import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthController } from './health.controller';
import { Order } from '../database/entities';

@Module({
    imports: [TypeOrmModule.forFeature([Order])],
    controllers: [HealthController],
})
export class HealthModule { }
