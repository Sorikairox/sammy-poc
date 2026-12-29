import { motionSchema, paletteSchema } from "@sammy/contracts";
import { z } from "zod";
import { type Tenant, tenantIdOf } from "../../../tenancy/domain/tenant.js";
import type { ShopSetup } from "../../domain/instance.js";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm");
const day = z.object({ opens: time, closes: time }).nullable();
const percent = z.number().min(0).max(100);

/** The slug is the subdomain. It also ends up in a schema name, hence the strict format. */
export const slugSchema = z
  .string()
  .max(40)
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, "Expected lowercase letters, digits and single dashes");

/** A file in `tenants/`. */
export const profileSchema = z.object({
  slug: slugSchema,
  name: z.string().min(1),
  tagline: z.string(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  country: z.string().regex(/^[A-Z]{2}$/),
  taxRate: percent,
  standardTaxRate: percent.optional(),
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

export function fromProfile(profile: z.infer<typeof profileSchema>): {
  tenant: Omit<Tenant, "running">;
  setup: ShopSetup;
} {
  const { country, taxRate, standardTaxRate, ...tenant } = profile;
  const { name, currency, slug } = tenant;
  return { tenant: { id: tenantIdOf(slug), ...tenant }, setup: { name, currency, country, taxRate, standardTaxRate } };
}
