import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { Order } from '../database/entities/order.entity';
import { Outbox } from '../database/entities/outbox.entity';

config();

export const dataSourceOptions: DataSourceOptions = {
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USERNAME || 'orders_user',
    password: process.env.DATABASE_PASSWORD || 'orders_pass',
    database: process.env.DATABASE_NAME || 'orders_db',
    entities: [Order, Outbox],
    migrations: ['dist/database/migrations/*.js'],
    synchronize: false,
    logging: process.env.NODE_ENV === 'development',
};

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
