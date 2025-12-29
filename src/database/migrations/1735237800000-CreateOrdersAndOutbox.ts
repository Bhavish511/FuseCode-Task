import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrdersAndOutbox1735237800000 implements MigrationInterface {
    name = 'CreateOrdersAndOutbox1735237800000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create enum type for order status
        await queryRunner.query(`
      CREATE TYPE "order_status_enum" AS ENUM ('draft', 'confirmed', 'closed')
    `);

        // Create orders table
        await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" text NOT NULL,
        "status" "order_status_enum" NOT NULL DEFAULT 'draft',
        "version" integer NOT NULL DEFAULT 1,
        "total_cents" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

        // Create indexes for orders
        await queryRunner.query(`
      CREATE INDEX "IDX_orders_tenant_id" ON "orders" ("tenant_id")
    `);

        await queryRunner.query(`
      CREATE INDEX "IDX_orders_tenant_created_id" ON "orders" ("tenant_id", "created_at" DESC, "id" DESC)
    `);

        // Create outbox table
        await queryRunner.query(`
      CREATE TABLE "outbox" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "event_type" text NOT NULL,
        "order_id" uuid NOT NULL,
        "tenant_id" text NOT NULL,
        "payload" jsonb NOT NULL,
        "published_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

        // Create index for outbox
        await queryRunner.query(`
      CREATE INDEX "IDX_outbox_order_id" ON "outbox" ("order_id")
    `);

        await queryRunner.query(`
      CREATE INDEX "IDX_outbox_published_at" ON "outbox" ("published_at") WHERE "published_at" IS NULL
    `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_outbox_published_at"`);
        await queryRunner.query(`DROP INDEX "IDX_outbox_order_id"`);
        await queryRunner.query(`DROP TABLE "outbox"`);
        await queryRunner.query(`DROP INDEX "IDX_orders_tenant_created_id"`);
        await queryRunner.query(`DROP INDEX "IDX_orders_tenant_id"`);
        await queryRunner.query(`DROP TABLE "orders"`);
        await queryRunner.query(`DROP TYPE "order_status_enum"`);
    }
}
