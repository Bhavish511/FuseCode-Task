import { ApiProperty } from '@nestjs/swagger';
import { OrderResponseDto } from './order-response.dto';

export class PaginatedOrdersResponseDto {
    @ApiProperty({ type: [OrderResponseDto] })
    items: OrderResponseDto[];

    @ApiProperty({ required: false, description: 'Cursor for next page' })
    nextCursor?: string;
}
