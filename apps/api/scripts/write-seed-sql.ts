/**
 * Genera apps/api/.seed/seed.sql con los datos de demostración.
 * Lo usan `pnpm db:seed` (D1 local) y `pnpm db:seed:remote` (D1 en Cloudflare).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildSeed } from "../src/db/seed";

const outDir = resolve(import.meta.dirname, "../.seed");
const outFile = resolve(outDir, "seed.sql");

const { statements, summary } = buildSeed();
mkdirSync(outDir, { recursive: true });
writeFileSync(
  outFile,
  `-- Generado por apps/api/scripts/write-seed-sql.ts el ${new Date().toISOString()}\n` +
    `-- DATOS DE DEMOSTRACIÓN (ficticios). No modifica admins ni mensajes de contacto.\n` +
    statements.map((s) => `${s};`).join("\n") +
    "\n",
);

console.log(`[seed] SQL generado en ${outFile}`);
console.table(summary);
