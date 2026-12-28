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
    /** Number of proxies in front of the API. They must pass the original Host header on. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .refine((config) => !config.DATABASE_URL === !config.COMMERCE_PLATFORM_SECRET, {
    message: "DATABASE_URL and COMMERCE_PLATFORM_SECRET go together: set both or neither",
  });
