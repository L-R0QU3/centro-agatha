import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

/**
 * En desarrollo carga variables desde apps/api/.env o, si no existe, desde el .env de la raíz.
 * En producción (Render, Docker) las variables llegan por el entorno.
 */
function loadLocalEnvFile(): void {
  if (process.env.NODE_ENV === "production") return;
  const candidates = [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../../.env")];
  const file = candidates.find((path) => existsSync(path));
  if (file) process.loadEnvFile(file);
}

loadLocalEnvFile();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatoria"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Variables de entorno inválidas:\n${details}`);
  }
  return result.data;
}
