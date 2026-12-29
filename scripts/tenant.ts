/**
 * Manages the shops, each with a Medusa of its own. The manager does the work
 * (apps/api/src/instances), so it has to be running: `pnpm dev:full` starts it.
 *
 *   pnpm tenant list
 *   pnpm tenant create   kumo [--port 9001]    (reads tenants/kumo.json)
 *   pnpm tenant update   kumo                  (applies a changed profile, and an upgrade)
 *   pnpm tenant stop     kumo
 *   pnpm tenant start    kumo
 *   pnpm tenant admin    kumo --email owner@example.com --password ...
 *   pnpm tenant menu     kumo                  (adds the profile's sample menu)
 *   pnpm tenant generate kumo platform         (a migration for a module of ours)
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { managerToken, medusaEnvironment } from "../apps/api/src/instances/adapters/medusa/medusa-environment.ts";

const root = join(import.meta.dirname, "..");
const commerce = join(root, "apps/commerce");

if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const required = (value: string | undefined, name: string): string => value || fail(`Missing ${name}`);

const USAGE = "Usage: pnpm tenant <list|create|update|start|stop|admin|menu|generate> <slug> [options]";
const { positionals, values: options } = parseArgs({
  allowPositionals: true,
  options: { email: { type: "string" }, password: { type: "string" }, port: { type: "string" } },
});
const [command, slug = "", ...rest] = positionals;
if (command !== "list" && !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug)) fail(USAGE);

const masterSecret = required(process.env.COMMERCE_MASTER_SECRET, "COMMERCE_MASTER_SECRET");
const manager = `http://127.0.0.1:${process.env.MANAGER_PORT ?? "3100"}/instances`;

interface Status {
  slug: string;
  name: string;
  url: string | null;
  state: string;
  problem: string | null;
}

async function call(path = "", body?: object): Promise<Response> {
  const response = await fetch(`${manager}${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${managerToken(masterSecret)}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => fail("The manager isn't running. Start it with `pnpm dev:full`, or `pnpm manager` in production."));
  if (!response.ok) {
    const { message } = (await response.json().catch(() => ({}))) as { message?: unknown };
    fail(typeof message === "string" ? message : `${JSON.stringify(message) ?? "No details"} (${response.status})`);
  }
  return response;
}

const list = async (): Promise<Status[]> => (await call()).json() as Promise<Status[]>;

/** Asks for it, then follows until it is done. */
async function follow(path: string, body: object, wanted: string[]): Promise<void> {
  await call(path, body);
  let last = "";
  for (;;) {
    const shop = (await list()).find((candidate) => candidate.slug === slug);
    if (!shop) fail(`${slug} is gone`);
    if (shop.state !== last) console.log(`${slug}: ${shop.state}`);
    last = shop.state;
    if (shop.state === "failed" || shop.state === "restarting") fail(shop.problem ?? "It failed");
    if (wanted.includes(shop.state)) {
      if (shop.state === "running") console.log(`Admin: ${shop.url}/app`);
      return;
    }
    await sleep(500);
  }
}

const profilePath = join(root, "tenants", `${slug}.json`);
function readProfile() {
  if (!existsSync(profilePath)) fail(`Describe the shop in ${profilePath} first. See tenants/kumo.json.`);
  const profile = JSON.parse(readFileSync(profilePath, "utf8"));
  if (profile.slug !== slug) fail(`${profilePath} is about "${profile.slug}"`);
  return profile;
}

/**
 * Medusa writes the schema it generated from into the migration. Every tenant
 * would then get its tables in that one tenant's schema. Without a name, they go
 * to the schema of the connection, which is the tenant's own.
 */
function withoutSchema(migration: string, schema: string): string {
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

function generate(module: string): void {
  const schema = `tenant_${slug.replaceAll("-", "_")}`;
  const settings = {
    databaseUrl: required(process.env.DATABASE_URL, "DATABASE_URL"),
    masterSecret,
    platformSecret: required(process.env.COMMERCE_PLATFORM_SECRET, "COMMERCE_PLATFORM_SECRET"),
    platformDomain: "localhost",
    apiUrl: "http://localhost:3000",
  };
  const directory = join(commerce, "src/modules", module, "migrations");
  // The snapshot of the last migration, to compare with: committed without a tenant.
  replaceInFiles(directory, ".json", (text) => text.replaceAll('"public"', `"${schema}"`));
  const { status } = spawnSync(join(commerce, "node_modules/.bin/medusa"), ["db:generate", module], {
    cwd: commerce,
    stdio: "inherit",
    env: medusaEnvironment(settings, { tenantId: schema, slug, port: 9000 }),
  });
  replaceInFiles(directory, ".json", (text) => text.replaceAll(`"${schema}"`, '"public"'));
  replaceInFiles(directory, ".ts", (text) => withoutSchema(text, schema));
  if (status !== 0) process.exit(status ?? 1);
}

switch (command) {
  case "list":
    console.table((await list()).map(({ problem, ...shop }) => ({ ...shop, problem: problem?.split("\n")[0] ?? "" })));
    break;
  case "create":
    await follow("", { profile: readProfile(), port: options.port ? Number(options.port) : undefined }, ["running"]);
    break;
  case "update":
    await follow("/update", { profile: readProfile() }, ["running", "stopped"]);
    break;
  case "start":
    await follow(`/${slug}/start`, {}, ["running"]);
    break;
  case "stop":
    await follow(`/${slug}/stop`, {}, ["stopped"]);
    break;
  case "admin":
    await call(`/${slug}/admins`, {
      email: required(options.email, "--email"),
      password: required(options.password, "--password"),
    });
    console.log(`${options.email} can sign in to ${slug}'s admin.`);
    break;
  case "menu":
    await call(`/${slug}/sample-menu`, { items: readProfile().sampleMenu ?? [] });
    console.log(`${slug} has its sample menu.`);
    break;
  case "generate":
    generate(required(rest[0], "the module's name"));
    break;
  default:
    fail(USAGE);
}
