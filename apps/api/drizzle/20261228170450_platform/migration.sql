CREATE SCHEMA IF NOT EXISTS "platform";
--> statement-breakpoint
CREATE TABLE "platform"."buyer" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."commission_entry" (
	"tenant_id" text,
	"order_id" text,
	"currency" text NOT NULL,
	"revenue" bigint NOT NULL,
	"tax" bigint NOT NULL,
	"cost" bigint NOT NULL,
	"profit" bigint NOT NULL,
	"amount" bigint NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "commission_entry_pkey" PRIMARY KEY("tenant_id","order_id"),
	CONSTRAINT "commission_entry_amount_not_negative" CHECK ("amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "platform"."session" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_active_at" timestamp with time zone NOT NULL,
	"mfa" jsonb,
	"metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "platform"."tenant" (
	"id" text PRIMARY KEY,
	"slug" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"tagline" text NOT NULL,
	"currency" text NOT NULL,
	"time_zone" text NOT NULL,
	"pickup_address" text NOT NULL,
	"opening_week" jsonb NOT NULL,
	"preparation_minutes" integer NOT NULL,
	"theme" jsonb NOT NULL,
	"commerce_url" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "platform"."session" ("user_id");--> statement-breakpoint
CREATE INDEX "session_expires_at_index" ON "platform"."session" ("expires_at");--> statement-breakpoint
ALTER TABLE "platform"."commission_entry" ADD CONSTRAINT "commission_entry_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "platform"."tenant"("id");--> statement-breakpoint
ALTER TABLE "platform"."session" ADD CONSTRAINT "session_user_id_buyer_id_fkey" FOREIGN KEY ("user_id") REFERENCES "platform"."buyer"("id") ON DELETE CASCADE;