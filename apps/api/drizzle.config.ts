import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/shared/postgres/schema.ts",
  out: "./drizzle",
});
