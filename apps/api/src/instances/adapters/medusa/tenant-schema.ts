import type { ClientBase } from "pg";

/**
 * Prepares a PostgreSQL schema for one tenant's Medusa instance.
 *
 * Medusa supports a custom schema, but some of its migrations look objects up in
 * the whole database before creating them ("does any type with this name exist?").
 * With one schema per tenant, that holds for the first tenant only: every later
 * one skips the creation and then fails. Creating those objects in the tenant's
 * schema up front makes the migrations skip them for everyone.
 *
 * Checked against Medusa 2.25.6. When upgrading, provision two tenants in a
 * scratch database before rolling out: the first one alone proves nothing.
 *
 * Known limit: Medusa's Search module (`src/search/`) can't be used this way. It
 * needs pg_trgm's operator class on the search_path, which holds only the
 * tenant's schema. Menus are small enough for the storefront to filter itself.
 */
export async function prepareTenantSchema(client: ClientBase, schema: string): Promise<void> {
  const tenant = client.escapeIdentifier(schema);

  // An extension exists once per database. Left to Medusa, it would be installed
  // inside the first tenant's schema and disappear along with that tenant.
  await client.query(`
    CREATE SCHEMA IF NOT EXISTS extensions;
    CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA extensions;
    CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA extensions;
    CREATE SCHEMA IF NOT EXISTS ${tenant};
  `);

  // Enums from the order module's Migration20240604100512.
  for (const [name, values] of Object.entries({
    return_status_enum: ["requested", "received", "partially_received", "canceled"],
    order_claim_type_enum: ["refund", "replace"],
    claim_reason_enum: ["missing_item", "wrong_item", "production_failure", "other"],
  })) {
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_type WHERE typname = $1 AND typnamespace = $2::regnamespace",
      [name, tenant],
    );
    if (!rowCount) {
      const labels = values.map((value) => client.escapeLiteral(value)).join(", ");
      await client.query(`CREATE TYPE ${tenant}.${name} AS ENUM (${labels})`);
    }
  }
}
