import { defineConfig, loadEnv } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

/** No fallbacks: a default here could silently point one tenant at another's data. */
function required(name: string): string {
  const value = process.env[name]
  // One build serves every tenant, so there is no tenant to configure yet.
  if (!value && process.argv.includes("build")) {
    return "build"
  }
  if (!value) {
    throw new Error(
      `${name} is not set. Medusa is started by the manager: see "pnpm tenant" in README.md.`
    )
  }
  return value
}

const slug = required("TENANT_SLUG")

// Read by src/api/platform. Checked here so that an instance never starts without it.
required("PLATFORM_TOKEN")
// Read by src/lib/platform-api.ts, likewise.
required("PLATFORM_API_URL")
required("SHOP_HOST")
required("ADMIN_URL")

/** Shop owners start in Japanese. Anyone can still pick another language in their profile. */
const japaneseByDefault = {
  name: "japanese-by-default",
  transformIndexHtml: () => [
    {
      tag: "script",
      injectTo: "head-prepend" as const,
      children: `if (!localStorage.getItem("lng")) localStorage.setItem("lng", "ja")`,
    },
  ],
}

/** Medusa's home is the order list. Ours is the dashboard: see also `widgets/start-on-dashboard.tsx`. */
const startOnDashboard = {
  name: "start-on-dashboard",
  transformIndexHtml: () => [
    {
      tag: "script",
      injectTo: "head-prepend" as const,
      children: `if (/^\\/app\\/?$/.test(location.pathname)) history.replaceState(null, "", "/app/counter")`,
    },
  ],
}

module.exports = defineConfig({
  admin: { vite: () => ({ plugins: [japaneseByDefault, startOnDashboard] }) },
  modules: [
    { resolve: "./src/modules/platform" },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [{ resolve: "./src/modules/shop-payment", id: "connect" }],
      },
    },
  ],
  projectConfig: {
    databaseUrl: required("DATABASE_URL"),
    // Tenant isolation: every instance only ever sees its own PostgreSQL schema.
    databaseSchema: required("DATABASE_SCHEMA"),
    // Several tenants may share one Redis.
    redisUrl: process.env.REDIS_URL,
    redisPrefix: `${slug}:`,
    http: {
      storeCors: required("STORE_CORS"),
      adminCors: required("ADMIN_CORS"),
      authCors: required("AUTH_CORS"),
      jwtSecret: required("JWT_SECRET"),
      cookieSecret: required("COOKIE_SECRET"),
    },
  },
})
