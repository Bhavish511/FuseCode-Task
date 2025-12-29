import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../../database/entities';

export class OrderResponseDto {
    @ApiProperty({ example: 'uuid-here' })
    id: string;

    @ApiProperty({ example: 'tenant-123' })
    tenantId: string;

    @ApiProperty({ enum: OrderStatus, example: OrderStatus.DRAFT })
    status: OrderStatus;

    @ApiProperty({ example: 1 })
    version: number;

    @ApiProperty({ example: 1234, required: false })
    totalCents?: number | null;

    @ApiProperty()
    createdAt: Date;

    @ApiProperty()
    updatedAt: Date;
}
