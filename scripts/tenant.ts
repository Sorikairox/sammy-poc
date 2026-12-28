/**
 * Provisions and runs one Medusa instance per tenant.
 *
 *   pnpm tenant provision kumo --port 9001      (reads tenants/kumo.json)
 *   pnpm tenant menu      kumo                  (adds the profile's sample menu)
 *   pnpm tenant admin     kumo --email owner@example.com --password ...
 *   pnpm tenant dev       kumo --port 9001
 *   pnpm tenant start     kumo --port 9001      (after `pnpm build`)
 *   pnpm tenant generate  kumo platform         (a migration for a module of ours)
 *
 * All instances run the same code (apps/commerce) against the same database;
 * what separates them is their PostgreSQL schema and their secrets.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import pg from "pg";
import { prepareTenantSchema } from "./tenant-schema.ts";

const root = join(import.meta.dirname, "..");
const commerce = join(root, "apps/commerce");
const platformCli = join(root, "apps/api/dist/cli.js");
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
    email: { type: "string" },
    password: { type: "string" },
    port: { type: "string" },
    url: { type: "string" },
  },
});
const [command, slug = "", ...rest] = positionals;

// The slug is the subdomain. It also ends up in a schema name, hence the strict format.
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) {
  fail("Usage: pnpm tenant <provision|menu|admin|dev|start|generate> <slug> [options]");
}

const databaseUrl = required(process.env.DATABASE_URL, "DATABASE_URL");
const masterSecret = required(process.env.COMMERCE_MASTER_SECRET, "COMMERCE_MASTER_SECRET");
const platformSecret = required(process.env.COMMERCE_PLATFORM_SECRET, "COMMERCE_PLATFORM_SECRET");
const schema = `tenant_${slug.replaceAll("-", "_")}`;

/**
 * Medusa trusts any token signed with its JWT secret. With a shared secret, an
 * admin of one tenant would be accepted by every other tenant's instance.
 */
const secretFor = (purpose: string) =>
  createHmac("sha256", masterSecret).update(`${purpose}:${slug}`).digest("base64url");

/**
 * What the platform's API calls this tenant's instance with. The API holds the
 * secret behind it, so it is a separate one: the API can't sign admin logins.
 * `MedusaClient` in apps/api derives the same token.
 */
const platformToken = createHmac("sha256", platformSecret).update(schema).digest("base64url");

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
      PLATFORM_TOKEN: platformToken,
      // The API finds the shop by its subdomain, also when Medusa calls it.
      PLATFORM_API_URL: process.env.PLATFORM_API_URL ?? "http://localhost:3000",
      SHOP_HOST: `${slug}.${process.env.PLATFORM_DOMAIN ?? "localhost"}`,
      ADMIN_URL: process.env.ADMIN_CORS?.split(",")[0] ?? adminOrigin,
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

function run(file: string, args: string[]): void {
  const { status } = spawnSync(process.execPath, [file, ...args], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
  if (status !== 0) process.exit(status ?? 1);
}

/**
 * Medusa writes the schema it generated from into the migration. Every tenant
 * would then get its tables in that one tenant's schema. Without a name, they go
 * to the schema of the connection, which is the tenant's own.
 */
function withoutSchema(migration: string): string {
  const statement = new RegExp(`(create|drop) schema if (not )?exists "${schema}"`);
  const lines = migration.split("\n").filter((line) => !statement.test(line));
  return lines.join("\n").replaceAll(`"${schema}".`, "");
}

function replaceInFiles(directory: string, extension: string, replace: (text: string) => string): void {
  if (!existsSync(directory)) return;
  for (const name of readdirSync(directory).filter((file) => file.endsWith(extension))) {
    writeFileSync(join(directory, name), replace(readFileSync(join(directory, name), "utf8")));
  }
}

const profilePath = join(root, "tenants", `${slug}.json`);
function readProfile() {
  if (!existsSync(profilePath)) fail(`Describe the shop in ${profilePath} first. See tenants/kumo.json.`);
  return JSON.parse(readFileSync(profilePath, "utf8"));
}

switch (command) {
  case "provision": {
    const profile = readProfile();
    if (!existsSync(platformCli)) fail("Run `pnpm build` first.");
    if (typeof profile.taxRate !== "number") fail("The profile needs a taxRate, in percent. 0 is allowed.");
    const tenant = {
      TENANT_NAME: required(profile.name, "name"),
      TENANT_CURRENCY: required(profile.currency, "currency"),
      TENANT_COUNTRY: required(profile.country, "country"),
      TENANT_TAX_RATE: String(profile.taxRate),
      TENANT_STANDARD_TAX_RATE: String(profile.standardTaxRate ?? ""),
    };
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      await prepareTenantSchema(client, schema);
    } finally {
      await client.end();
    }
    await medusa(["db:migrate"], tenant);
    run(platformCli, ["migrate"]);
    // Last: from here on, the shop is open to buyers.
    run(platformCli, ["register", profilePath, options.url ?? `http://localhost:${port}`]);
    console.log(`Tenant "${slug}" is ready in schema ${schema}.`);
    break;
  }
  case "menu":
    await medusa(["exec", "./src/scripts/add-sample-menu.ts"], {
      SAMPLE_MENU: JSON.stringify(readProfile().sampleMenu ?? []),
    });
    break;
  case "generate": {
    const module = required(rest[0], "the module's name");
    const directory = join(commerce, "src/modules", module, "migrations");
    // The snapshot of the last migration, to compare with: committed without a tenant.
    replaceInFiles(directory, ".json", (text) => text.replaceAll('"public"', `"${schema}"`));
    await medusa(["db:generate", module]);
    replaceInFiles(directory, ".json", (text) => text.replaceAll(`"${schema}"`, '"public"'));
    replaceInFiles(directory, ".ts", withoutSchema);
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
