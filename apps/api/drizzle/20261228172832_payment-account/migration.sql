CREATE TABLE "platform"."payment_account" (
	"tenant_id" text PRIMARY KEY,
	"stripe_account_id" text NOT NULL UNIQUE
);
--> statement-breakpoint
ALTER TABLE "platform"."payment_account" ADD CONSTRAINT "payment_account_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "platform"."tenant"("id");