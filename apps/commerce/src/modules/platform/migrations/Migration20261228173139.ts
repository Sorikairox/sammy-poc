import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228173139 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "pickup_order" add column if not exists "payment_id" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "pickup_order" drop column if exists "payment_id";`);
  }

}
