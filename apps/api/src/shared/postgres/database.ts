import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { PgAsyncDatabase } from "drizzle-orm/pg-core";
import pg from "pg";

export const MIGRATIONS = {
  migrationsFolder: join(import.meta.dirname, "../../../drizzle"),
  migrationsSchema: "platform",
  migrationsTable: "migration",
};

export function connect(url: string) {
  const pool = new pg.Pool({ connectionString: url });
  // Without a listener, losing an idle connection would stop the process.
  pool.on("error", (error) => console.error("PostgreSQL connection lost", error));
  return drizzle({ client: pool });
}

export type Connection = ReturnType<typeof connect>;
/** Any Drizzle driver for PostgreSQL: tests may run on an embedded one. */
export type Database = PgAsyncDatabase<any, any>;

export const migratePlatform = (connection: Connection) => migrate(connection, MIGRATIONS);
