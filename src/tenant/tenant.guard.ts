import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { MissingHeaderException } from '../exceptions';

export interface RequestWithTenant extends Request {
    tenantId: string;
}

@Injectable()
export class TenantGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<RequestWithTenant>();
        const tenantId = request.headers['x-tenant-id'] as string;

        if (!tenantId) {
            throw new MissingHeaderException('X-Tenant-Id');
        }

        request.tenantId = tenantId;
        return true;
    }
}
