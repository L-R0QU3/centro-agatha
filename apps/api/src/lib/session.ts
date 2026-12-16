import { ADMIN_SESSION_HOURS, type AdminUser } from "@centro-agatha/shared";
import { and, eq, gt } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Db } from "../db/client";
import { admins, adminSessions } from "../db/schema";
import type { AppEnv } from "../env";
import { HttpError } from "./errors";

/**
 * Cookie de sesión del panel. El prefijo __Host- obliga a Secure, Path=/ y sin Domain:
 * no se puede enviar por HTTP plano ni leer desde subdominios. HttpOnly la oculta de JavaScript
 * y SameSite=Strict impide que otro sitio la use (protección CSRF).
 */
export const SESSION_COOKIE = "agatha_admin";
const COOKIE_OPTIONS = { prefix: "host", httpOnly: true, sameSite: "Strict", path: "/" } as const;

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Crea una sesión: token aleatorio de 256 bits en la cookie, solo su hash en la BD. */
export async function startSession(c: Context<AppEnv>, adminId: string, now = new Date()) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(now.getTime() + ADMIN_SESSION_HOURS * 3_600_000);
  await c.var.db
    .insert(adminSessions)
    .values({ tokenHash: await sha256Hex(token), adminId, expiresAt });
  setCookie(c, SESSION_COOKIE, token, {
    ...COOKIE_OPTIONS,
    secure: true,
    maxAge: ADMIN_SESSION_HOURS * 3600,
  });
}

export async function endSession(c: Context<AppEnv>) {
  const token = getCookie(c, SESSION_COOKIE, "host");
  if (token) {
    await c.var.db.delete(adminSessions).where(eq(adminSessions.tokenHash, await sha256Hex(token)));
  }
  deleteCookie(c, SESSION_COOKIE, { ...COOKIE_OPTIONS, secure: true });
}

export async function findSessionAdmin(
  db: Db,
  token: string,
  now = new Date(),
): Promise<AdminUser | null> {
  const [row] = await db
    .select({ id: admins.id, email: admins.email, name: admins.name })
    .from(adminSessions)
    .innerJoin(admins, eq(admins.id, adminSessions.adminId))
    .where(
      and(eq(adminSessions.tokenHash, await sha256Hex(token)), gt(adminSessions.expiresAt, now)),
    )
    .limit(1);
  return row ?? null;
}

/** Exige una sesión válida. Deja al administrador en c.var.admin. */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE, "host");
  const admin = token ? await findSessionAdmin(c.var.db, token) : null;
  if (!admin) throw new HttpError(401, "Inicia sesión para continuar", "UNAUTHENTICATED");
  c.set("admin", admin);
  await next();
};

/**
 * Defensa CSRF adicional: en peticiones que modifican datos, si el navegador envía Origin
 * debe coincidir con el del sitio. (SameSite=Strict ya impide enviar la cookie desde otro sitio.)
 */
export const sameOrigin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin) {
      throw new HttpError(403, "Origen no permitido", "FORBIDDEN_ORIGIN");
    }
  }
  await next();
};
