import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USERNAME || 'orders_user',
    password: process.env.DATABASE_PASSWORD || 'orders_pass',
    database: process.env.DATABASE_NAME || 'orders_db',
}));
