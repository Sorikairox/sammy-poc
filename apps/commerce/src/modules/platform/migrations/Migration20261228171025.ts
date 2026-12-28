import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228171025 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "variant_cost" drop constraint if exists "variant_cost_variant_id_unique";`);
    this.addSql(`alter table if exists "product_commission" drop constraint if exists "product_commission_product_id_unique";`);
    this.addSql(`alter table if exists "pickup_order" drop constraint if exists "pickup_order_buyer_id_request_id_unique";`);
    this.addSql(`alter table if exists "pickup_order" drop constraint if exists "pickup_order_order_id_unique";`);
    this.addSql(`create table if not exists "pickup_order" ("id" text not null, "order_id" text not null, "buyer_id" text not null, "buyer_name" text not null, "request_id" text not null, "placed_at" timestamptz not null, "pickup_at" timestamptz not null, "lines" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_order_order_id_unique" ON "pickup_order" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_order_deleted_at" ON "pickup_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_order_buyer_id_request_id_unique" ON "pickup_order" ("buyer_id", "request_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_commission" ("id" text not null, "product_id" text not null, "rate_bps" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_commission_pkey" primary key ("id"), constraint CK_product_commission_rate_bps check (rate_bps >= 300 AND rate_bps <= 10000));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_commission_product_id_unique" ON "product_commission" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_commission_deleted_at" ON "product_commission" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "variant_cost" ("id" text not null, "variant_id" text not null, "cost" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "variant_cost_pkey" primary key ("id"), constraint CK_variant_cost_cost check (cost >= 0));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_variant_cost_variant_id_unique" ON "variant_cost" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_variant_cost_deleted_at" ON "variant_cost" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "pickup_order" cascade;`);

    this.addSql(`drop table if exists "product_commission" cascade;`);

    this.addSql(`drop table if exists "variant_cost" cascade;`);

  }

}
