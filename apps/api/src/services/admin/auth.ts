import type { AdminUser, LoginInput } from "@centro-agatha/shared";
import { eq, lt } from "drizzle-orm";
import type { Db } from "../../db/client";
import { admins, adminSessions } from "../../db/schema";
import { HttpError } from "../../lib/errors";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "../../lib/password";

/**
 * Verifica credenciales. El mensaje de error es el mismo si el correo no existe o si la
 * contraseña es incorrecta, y en ambos casos se calcula un hash: no se puede averiguar
 * qué correos tienen cuenta.
 */
export async function authenticate(db: Db, input: Required<LoginInput>): Promise<AdminUser> {
  const admin = await db.query.admins.findFirst({ where: eq(admins.email, input.email) });
  const ok = await verifyPassword(input.password, admin?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!admin || !ok) {
    throw new HttpError(401, "Correo o contraseña incorrectos", "INVALID_CREDENTIALS");
  }
  await db.batch([
    db.update(admins).set({ lastLoginAt: new Date() }).where(eq(admins.id, admin.id)),
    // Aprovecha el login para limpiar sesiones vencidas
    db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date())),
  ]);
  return { id: admin.id, email: admin.email, name: admin.name };
}
