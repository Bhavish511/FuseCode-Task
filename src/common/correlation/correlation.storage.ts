import { AsyncLocalStorage } from 'async_hooks';

export interface CorrelationContext {
    requestId: string;
}

export const correlationStorage = new AsyncLocalStorage<CorrelationContext>();

export function getCorrelationId(): string | undefined {
    return correlationStorage.getStore()?.requestId;
}
