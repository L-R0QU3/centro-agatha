import { defineConfig } from "vitest/config";

/**
 * Los tests usan un D1 local real (Wrangler/Miniflare) en memoria: no hace falta Docker
 * ni una base externa. Cada archivo de test crea su propia base aislada.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
