/**
 * Used by `pnpm tenant provision`:
 *
 *   node dist/cli.js migrate
 *   node dist/cli.js register tenants/kumo.json http://localhost:9001
 */
import { readFileSync } from "node:fs";
import { motionSchema, paletteSchema } from "@sammy/contracts";
import { z } from "zod";
import { connect, migratePlatform } from "./shared/postgres/database.js";
import { PostgresTenantDirectory } from "./tenancy/adapters/postgres/postgres-tenant-directory.js";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm");
const day = z.object({ opens: time, closes: time }).nullable();

const profileSchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  tagline: z.string(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  timeZone: z.string().refine(isTimeZone, "Unknown time zone"),
  pickupAddress: z.string().min(1),
  openingWeek: z.tuple([day, day, day, day, day, day, day]),
  preparationMinutes: z.number().int().min(0),
  theme: z.object({ palette: paletteSchema, motion: motionSchema }),
});

function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const [command, profilePath = "", commerceUrl = ""] = process.argv.slice(2);
const connection = connect(z.string().min(1).parse(process.env.DATABASE_URL));
try {
  if (command === "migrate") {
    await migratePlatform(connection);
  } else if (command === "register") {
    const profile = profileSchema.parse(JSON.parse(readFileSync(profilePath, "utf8")));
    // The same as the tenant's Medusa schema: see scripts/tenant.ts.
    const id = `tenant_${profile.slug.replaceAll("-", "_")}`;
    await new PostgresTenantDirectory(connection).register({ id, ...profile }, z.url().parse(commerceUrl));
    console.log(`${profile.name} is registered, with its Medusa at ${commerceUrl}.`);
  } else {
    throw new Error("Usage: cli.js <migrate|register>");
  }
} finally {
  await connection.$client.end();
}
