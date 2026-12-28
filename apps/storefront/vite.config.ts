import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The original Host must get through: the API finds the shop by its subdomain.
    proxy: { "/api": { target: "http://localhost:3000", changeOrigin: false } },
  },
  test: { globals: true, environment: "happy-dom" },
});
