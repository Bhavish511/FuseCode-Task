import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestWithTenant } from './tenant.guard';

export const TenantId = createParamDecorator(
    (data: unknown, ctx: ExecutionContext): string => {
        const request = ctx.switchToHttp().getRequest<RequestWithTenant>();
        return request.tenantId;
    },
);
