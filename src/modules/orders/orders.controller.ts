import {
    Controller,
    Post,
    Patch,
    Get,
    Body,
    Param,
    Query,
    Headers,
    UseGuards,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader, ApiResponse } from '@nestjs/swagger';
import { TenantGuard, TenantId } from '../../tenant';
import { OrdersService } from './services/orders.service';
import { IdempotencyService } from './services/idempotency.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ConfirmOrderDto } from './dto/confirm-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { PaginatedOrdersResponseDto } from './dto/paginated-response.dto';
import { MissingHeaderException } from '../../common/exceptions';

@ApiTags('Orders')
@Controller('api/v1/orders')
@UseGuards(TenantGuard)
export class OrdersController {
    constructor(
        private readonly ordersService: OrdersService,
        private readonly idempotencyService: IdempotencyService,
    ) { }

    @Post()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Create a draft order (idempotent)' })
    @ApiHeader({ name: 'X-Tenant-Id', required: true })
    @ApiHeader({ name: 'Idempotency-Key', required: true })
    @ApiHeader({ name: 'X-Request-ID', required: false })
    @ApiResponse({ status: 200, type: OrderResponseDto })
    @ApiResponse({ status: 409, description: 'Idempotency conflict' })
    async createOrder(
        @TenantId() tenantId: string,
        @Headers('idempotency-key') idempotencyKey: string,
        @Body() body: CreateOrderDto,
    ): Promise<OrderResponseDto> {
        if (!idempotencyKey) {
            throw new MissingHeaderException('Idempotency-Key');
        }

        // Check idempotency
        const cachedResponse = await this.idempotencyService.check(
            tenantId,
            idempotencyKey,
            body,
        );

        if (cachedResponse) {
            return cachedResponse;
        }

        // Create order
        const order = await this.ordersService.createOrder(tenantId);

        const response: OrderResponseDto = {
            id: order.id,
            tenantId: order.tenantId,
            status: order.status,
            version: order.version,
            totalCents: order.totalCents,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        };

        // Store in idempotency cache
        await this.idempotencyService.store(
            tenantId,
            idempotencyKey,
            body,
            response,
        );

        return response;
    }

    @Patch(':id/confirm')
    @ApiOperation({ summary: 'Confirm order with optimistic locking' })
    @ApiHeader({ name: 'X-Tenant-Id', required: true })
    @ApiHeader({ name: 'If-Match', required: true, description: 'Version number' })
    @ApiHeader({ name: 'X-Request-ID', required: false })
    @ApiResponse({ status: 200, type: OrderResponseDto })
    @ApiResponse({ status: 409, description: 'Optimistic lock failure' })
    async confirmOrder(
        @Param('id') orderId: string,
        @TenantId() tenantId: string,
        @Headers('if-match') ifMatch: string,
        @Body() dto: ConfirmOrderDto,
    ): Promise<OrderResponseDto> {
        if (!ifMatch) {
            throw new MissingHeaderException('If-Match');
        }

        const expectedVersion = parseInt(ifMatch.replace(/"/g, ''), 10);

        const order = await this.ordersService.confirmOrder(
            orderId,
            tenantId,
            expectedVersion,
            dto.totalCents,
        );

        return {
            id: order.id,
            tenantId: order.tenantId,
            status: order.status,
            version: order.version,
            totalCents: order.totalCents,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        };
    }

    @Post(':id/close')
    @ApiOperation({ summary: 'Close order with transactional outbox' })
    @ApiHeader({ name: 'X-Tenant-Id', required: true })
    @ApiHeader({ name: 'X-Request-ID', required: false })
    @ApiResponse({ status: 200, type: OrderResponseDto })
    async closeOrder(
        @Param('id') orderId: string,
        @TenantId() tenantId: string,
    ): Promise<OrderResponseDto> {
        const order = await this.ordersService.closeOrder(orderId, tenantId);

        return {
            id: order.id,
            tenantId: order.tenantId,
            status: order.status,
            version: order.version,
            totalCents: order.totalCents,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        };
    }

    @Get()
    @ApiOperation({ summary: 'List orders with keyset pagination' })
    @ApiHeader({ name: 'X-Tenant-Id', required: true })
    @ApiHeader({ name: 'X-Request-ID', required: false })
    @ApiResponse({ status: 200, type: PaginatedOrdersResponseDto })
    async listOrders(
        @TenantId() tenantId: string,
        @Query('limit') limit?: number,
        @Query('cursor') cursor?: string,
    ): Promise<PaginatedOrdersResponseDto> {
        const { items, nextCursor } = await this.ordersService.listOrders(
            tenantId,
            limit ? parseInt(limit.toString(), 10) : 20,
            cursor,
        );

        return {
            items: items.map((order) => ({
                id: order.id,
                tenantId: order.tenantId,
                status: order.status,
                version: order.version,
                totalCents: order.totalCents,
                createdAt: order.createdAt,
                updatedAt: order.updatedAt,
            })),
            nextCursor,
        };
    }
}
