import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
    port: parseInt(process.env.PORT || '3000', 10),
    serviceName: process.env.SERVICE_NAME || 'orders-service',
    nodeEnv: process.env.NODE_ENV || 'development',
}));
