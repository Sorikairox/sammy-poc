import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { type Database, MIGRATIONS } from "../src/shared/postgres/database.js";

/** A real PostgreSQL inside the test process, with the platform's schema and nothing in it. */
export async function embeddedPostgres(): Promise<{ database: Database; close: () => Promise<void> }> {
  const client = new PGlite();
  const database = drizzle({ client });
  await migrate(database, MIGRATIONS);
  return { database, close: () => client.close() };
}
