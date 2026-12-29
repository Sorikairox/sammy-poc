import { z } from "zod";

export const configSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().default(3000),
    /** Shops live at <slug>.<PLATFORM_DOMAIN>. */
    PLATFORM_DOMAIN: z.string().min(1).default("localhost"),
    /** Set to PLATFORM_DOMAIN to share one sign-in between all shops. Browsers don't allow it for localhost. */
    SESSION_COOKIE_DOMAIN: z.string().min(1).optional(),
    /**
     * Set both of these to use PostgreSQL and the shops' Medusa instances. Without
     * them, the API runs on in-memory adapters and forgets everything on restart.
     */
    DATABASE_URL: z.string().min(1).optional(),
    COMMERCE_PLATFORM_SECRET: z.string().min(16).optional(),
    /** Set all three for real payments: see README.md. Without them, payments are play money. */
    STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk)_/).optional(),
    STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_").optional(),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
    /** Only to test against something else than Stripe, such as stripe-mock. */
    STRIPE_API_URL: z.url().optional(),
    /** Number of proxies in front of the API. They must pass the original Host header on. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .refine((config) => !config.DATABASE_URL === !config.COMMERCE_PLATFORM_SECRET, {
    message: "DATABASE_URL and COMMERCE_PLATFORM_SECRET go together: set both or neither",
  })
  .refine(
    ({ STRIPE_SECRET_KEY: secret, STRIPE_PUBLISHABLE_KEY: publishable, STRIPE_WEBHOOK_SECRET: webhook }) =>
      !secret === !publishable && !secret === !webhook,
    { message: "Set all of STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY and STRIPE_WEBHOOK_SECRET, or none" },
  )
  .refine((config) => !config.STRIPE_SECRET_KEY || config.DATABASE_URL, {
    message: "Stripe needs DATABASE_URL, to remember which account belongs to which shop",
  })
  .refine((config) => config.NODE_ENV !== "production" || config.STRIPE_SECRET_KEY, {
    message: "Production needs Stripe: without it, shops would hand out orders nobody paid for",
  });

/** For the manager, a process of its own: see `manager.ts`. */
export const managerConfigSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MANAGER_PORT: z.coerce.number().int().default(3100),
  DATABASE_URL: z.string().min(1),
  COMMERCE_MASTER_SECRET: z.string().min(16),
  COMMERCE_PLATFORM_SECRET: z.string().min(16),
  PLATFORM_DOMAIN: z.string().min(1).default("localhost"),
  /** Where the shops' Medusas reach the API. */
  PLATFORM_API_URL: z.url().default("http://localhost:3000"),
  /** Where the API reaches this machine. */
  INSTANCES_HOST: z.string().min(1).default("localhost"),
  /** Where owners open their admin, such as https://{slug}-admin.example.com. By default, the instance's own port. */
  ADMIN_URL: z.string().refine((url) => URL.canParse(url.replaceAll("{slug}", "x")), "Expected a URL").optional(),
});
