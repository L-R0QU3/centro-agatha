import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    server: "src/server.ts",
    migrate: "src/scripts/migrate.ts",
    seed: "src/scripts/seed.ts",
  },
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // El paquete compartido se publica como código TS: se incluye dentro del bundle.
  noExternal: ["@centro-agatha/shared"],
});
