import { defineConfig } from "vitest/config";

/**
 * Tests de integración contra un PostgreSQL real.
 * Usan una base aparte (<nombre>_test) que se crea y migra sola en el globalSetup.
 * Requisito: la BD de docker compose corriendo (pnpm db:up).
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/integration/**/*.test.ts"],
    globalSetup: ["test/integration/global-setup.ts"],
    // Todos los archivos comparten la misma BD de pruebas: se ejecutan de a uno.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
