import { defineConfig } from "vitest/config";

/** Tests unitarios: no necesitan base de datos. */
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts", "src/**/*.test.ts"],
    exclude: ["test/integration/**", "**/node_modules/**"],
  },
});
