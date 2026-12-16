/**
 * Crea (o actualiza la contraseña de) una cuenta del panel de administración.
 *
 * Pide correo, nombre y contraseña (la contraseña no se muestra al escribirla), calcula el hash
 * PBKDF2 y escribe apps/api/.seed/admin.sql. Los scripts `pnpm admin:create` y
 * `pnpm admin:create:remote` ejecutan ese SQL en D1 y luego lo borran.
 *
 * Uso no interactivo (CI, o si la consola no permite ocultar lo que se escribe):
 * define las variables ADMIN_EMAIL, ADMIN_NAME y ADMIN_PASSWORD.
 * Al cambiar la contraseña de una cuenta existente se cierran todas sus sesiones.
 */
import { loginInputSchema, newPasswordSchema } from "@centro-agatha/shared";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { sqlLiteral } from "../src/db/seed";
import { hashPassword } from "../src/lib/password";

/**
 * Un único lector (readline) para todas las preguntas. Las contraseñas se ocultan silenciando
 * la salida mientras se escriben: readline procesa el teclado igual en PowerShell, CMD,
 * Windows Terminal, macOS y Linux (incluidos los saltos de línea \r\n de Windows).
 */
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
const output = rl as unknown as { _writeToOutput: (text: string) => void };
const writeToOutput = output._writeToOutput.bind(rl);
output._writeToOutput = (text: string) => {
  if (!muted) writeToOutput(text);
  else if (text.includes("\n")) writeToOutput("\n");
};
rl.on("SIGINT", () => {
  rl.close();
  console.error("\n[admin] Cancelado.");
  process.exit(130);
});

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((done) => {
    if (hidden) {
      process.stdout.write(question);
      muted = true;
    }
    rl.question(hidden ? "" : question, (answer) => {
      muted = false;
      done(hidden ? answer : answer.trim());
    });
  });
}

/** Pide la contraseña dos veces; si no es válida explica por qué y la vuelve a pedir. */
async function askPassword(): Promise<string> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const password = await ask("Contraseña (mín. 12 caracteres, no se muestra): ", true);
    const parsed = newPasswordSchema.safeParse(password);
    if (!parsed.success) {
      console.log(
        password.length === 0
          ? "  No se recibió ninguna contraseña. Escríbela y presiona Enter."
          : `  ${parsed.error.issues[0]!.message} (escribiste ${[...password].length}).`,
      );
      continue;
    }
    const again = await ask("Repite la contraseña: ", true);
    if (again !== password) {
      console.log("  Las contraseñas no coinciden. Probemos de nuevo.");
      continue;
    }
    return parsed.data;
  }
  throw new Error("Demasiados intentos. Vuelve a ejecutar el comando.");
}

async function main() {
  const email = process.env.ADMIN_EMAIL ?? (await ask("Correo del administrador: "));
  const parsedEmail = loginInputSchema.shape.email.safeParse(email);
  if (!parsedEmail.success) throw new Error(`Correo inválido: "${email}"`);

  const name = process.env.ADMIN_NAME ?? (await ask("Nombre para mostrar: "));
  if (name.trim().length < 2) throw new Error("Ingresa un nombre de al menos 2 caracteres");

  const envPassword = process.env.ADMIN_PASSWORD;
  const password = envPassword === undefined ? await askPassword() : envPassword;
  rl.close();
  const parsedPassword = newPasswordSchema.safeParse(password);
  if (!parsedPassword.success) throw new Error(parsedPassword.error.issues[0]!.message);

  const hash = await hashPassword(parsedPassword.data);
  const e = sqlLiteral(parsedEmail.data);
  const sql = [
    `-- Generado por create-admin-sql.ts. Contiene solo el hash, nunca la contraseña.`,
    `INSERT INTO admins (id, email, password_hash, name) VALUES (${sqlLiteral(crypto.randomUUID())}, ${e}, ${sqlLiteral(hash)}, ${sqlLiteral(name.trim())})`,
    `  ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, name = excluded.name,`,
    `  updated_at = cast(unixepoch('subsec') * 1000 as integer);`,
    `DELETE FROM admin_sessions WHERE admin_id = (SELECT id FROM admins WHERE email = ${e});`,
  ].join("\n");

  const outDir = resolve(import.meta.dirname, "../.seed");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, "admin.sql"), `${sql}\n`);
  console.log(`[admin] Cuenta lista para ${parsedEmail.data}. Aplicando en D1…`);
}

main().catch((error: unknown) => {
  rl.close();
  const message = error instanceof Error ? error.message : String(error);
  console.error(`\n[admin] ✖ ${message}\n`);
  process.exit(1);
});
