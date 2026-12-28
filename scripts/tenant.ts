/**
 * Provisions and runs one Medusa instance per tenant.
 *
 *   pnpm tenant provision kumo --name "Kumo Coffee" --currency jpy --country jp
 *   pnpm tenant admin     kumo --email owner@example.com --password ...
 *   pnpm tenant dev       kumo --port 9001
 *   pnpm tenant start     kumo --port 9001      (after `pnpm build`)
 *
 * All instances run the same code (apps/commerce) against the same database;
 * what separates them is their PostgreSQL schema and their secrets.
 */
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import pg from "pg";
import { prepareTenantSchema } from "./tenant-schema.ts";

const root = join(import.meta.dirname, "..");
const commerce = join(root, "apps/commerce");
const medusaCli = join(commerce, "node_modules/.bin/medusa");

if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function required(value: string | undefined, name: string): string {
  return value || fail(`Missing ${name}`);
}

const { positionals, values: options } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: "string" },
    currency: { type: "string" },
    country: { type: "string" },
    email: { type: "string" },
    password: { type: "string" },
    port: { type: "string" },
  },
});
const [command, slug = ""] = positionals;

// The slug is the subdomain. It also ends up in a schema name, hence the strict format.
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) {
  fail("Usage: pnpm tenant <provision|admin|dev|start> <slug> [options]");
}

const databaseUrl = required(process.env.DATABASE_URL, "DATABASE_URL");
const masterSecret = required(process.env.COMMERCE_MASTER_SECRET, "COMMERCE_MASTER_SECRET");
const schema = `tenant_${slug.replaceAll("-", "_")}`;

/**
 * Medusa trusts any token signed with its JWT secret. With a shared secret, an
 * admin of one tenant would be accepted by every other tenant's instance.
 */
const secretFor = (purpose: string) =>
  createHmac("sha256", masterSecret).update(`${purpose}:${slug}`).digest("base64url");

const port = options.port ?? "9000";
const adminOrigin = `http://localhost:${port}`;

function medusa(args: string[], extraEnv: Record<string, string> = {}, cwd = commerce): Promise<void> {
  const child = spawn(medusaCli, args, {
    cwd,
    stdio: "inherit",
    env: {
      ...process.env,
      TENANT_SLUG: slug,
      DATABASE_URL: databaseUrl,
      DATABASE_SCHEMA: schema,
      JWT_SECRET: secretFor("jwt"),
      COOKIE_SECRET: secretFor("cookie"),
      STORE_CORS: process.env.STORE_CORS ?? `http://${slug}.localhost:5173`,
      ADMIN_CORS: process.env.ADMIN_CORS ?? adminOrigin,
      AUTH_CORS: process.env.AUTH_CORS ?? adminOrigin,
      PORT: port,
      ...extraEnv,
    },
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => child.kill(signal));
  }
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", (code, signal) =>
      code === 0 || signal ? resolve() : reject(new Error(`medusa ${args[0]} exited with ${code}`)),
    );
  });
}

switch (command) {
  case "provision": {
    const tenant = {
      TENANT_NAME: required(options.name, "--name"),
      TENANT_CURRENCY: required(options.currency, "--currency"),
      TENANT_COUNTRY: required(options.country, "--country"),
    };
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      await prepareTenantSchema(client, schema);
    } finally {
      await client.end();
    }
    await medusa(["db:migrate"], tenant);
    console.log(`Tenant "${slug}" is ready in schema ${schema}.`);
    break;
  }
  case "admin":
    await medusa([
      "user",
      "--email",
      required(options.email, "--email"),
      "--password",
      required(options.password, "--password"),
    ]);
    break;
  case "dev":
    await medusa(["develop"]);
    break;
  case "start":
    await medusa(["start"], { NODE_ENV: "production" }, join(commerce, ".medusa/server"));
    break;
  default:
    fail(`Unknown command "${command}"`);
}
