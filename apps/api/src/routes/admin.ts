import {
  adminAppointmentsQuerySchema,
  adminMessagesQuerySchema,
  appointmentUpdateSchema,
  availabilityInputSchema,
  categoryInputSchema,
  exceptionInputSchema,
  loginInputSchema,
  messageUpdateSchema,
  postInputSchema,
  therapistInputSchema,
} from "@centro-agatha/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { noStore } from "../lib/cache";
import { enforceFormLimit } from "../lib/rate-limit";
import { endSession, requireAdmin, sameOrigin, startSession } from "../lib/session";
import { parseInput } from "../lib/validate";
import { listAppointments, updateAppointment } from "../services/admin/appointments";
import { authenticate } from "../services/admin/auth";
import {
  createPost,
  deleteCategory,
  deletePost,
  getAdminPost,
  listAdminCategories,
  listAdminPosts,
  saveCategory,
  updatePost,
} from "../services/admin/blog";
import { getDashboard } from "../services/admin/dashboard";
import { deleteMessage, listMessages, updateMessage } from "../services/admin/messages";
import {
  addException,
  createTherapist,
  deleteException,
  getAdminTherapist,
  listAdminTherapists,
  replaceAvailability,
  updateTherapist,
} from "../services/admin/therapists";

const idParam = z.object({ id: z.string().min(1).max(64) });
const body = async (c: { req: { json: () => Promise<unknown> } }) => c.req.json();

/**
 * /api/admin — panel de administración.
 * Todo responde con Cache-Control: no-store (hay datos personales) y verifica el origen en
 * las peticiones que modifican datos. Salvo el login, todo exige una sesión válida.
 */
export const adminRoutes = new Hono<AppEnv>()
  .use(noStore, sameOrigin)

  // -------------------------------------------------------------------------
  // Sesión
  // -------------------------------------------------------------------------
  .post("/auth/login", async (c) => {
    await enforceFormLimit(c, "login");
    const input = parseInput(loginInputSchema, await body(c));
    const admin = await authenticate(c.var.db, input);
    await startSession(c, admin.id);
    return c.json(admin);
  })
  .post("/auth/logout", async (c) => {
    await endSession(c);
    return c.body(null, 204);
  })

  .use(requireAdmin)
  .get("/auth/me", (c) => c.json(c.var.admin))

  // -------------------------------------------------------------------------
  // Resumen y citas
  // -------------------------------------------------------------------------
  .get("/dashboard", async (c) => c.json(await getDashboard(c.var.db)))
  .get("/appointments", async (c) => {
    const query = parseInput(adminAppointmentsQuerySchema, c.req.query());
    return c.json(await listAppointments(c.var.db, query));
  })
  .patch("/appointments/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(appointmentUpdateSchema, await body(c));
    return c.json(await updateAppointment(c.var.db, id, input));
  })

  // -------------------------------------------------------------------------
  // Terapeutas y disponibilidad
  // -------------------------------------------------------------------------
  .get("/therapists", async (c) => c.json(await listAdminTherapists(c.var.db)))
  .post("/therapists", async (c) => {
    const input = parseInput(therapistInputSchema, await body(c));
    return c.json(await createTherapist(c.var.db, input), 201);
  })
  .get("/therapists/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    return c.json(await getAdminTherapist(c.var.db, id));
  })
  .put("/therapists/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(therapistInputSchema, await body(c));
    return c.json(await updateTherapist(c.var.db, id, input));
  })
  .put("/therapists/:id/availability", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(availabilityInputSchema, await body(c));
    return c.json(await replaceAvailability(c.var.db, id, input));
  })
  .post("/therapists/:id/exceptions", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(exceptionInputSchema, await body(c));
    return c.json(await addException(c.var.db, id, input), 201);
  })
  .delete("/therapists/:id/exceptions/:exceptionId", async (c) => {
    const { id, exceptionId } = parseInput(
      idParam.extend({ exceptionId: z.string().min(1).max(64) }),
      c.req.param(),
    );
    await deleteException(c.var.db, id, exceptionId);
    return c.body(null, 204);
  })

  // -------------------------------------------------------------------------
  // Blog
  // -------------------------------------------------------------------------
  .get("/blog/posts", async (c) => c.json(await listAdminPosts(c.var.db)))
  .post("/blog/posts", async (c) => {
    const input = parseInput(postInputSchema, await body(c));
    return c.json(await createPost(c.var.db, input), 201);
  })
  .get("/blog/posts/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    return c.json(await getAdminPost(c.var.db, id));
  })
  .put("/blog/posts/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(postInputSchema, await body(c));
    return c.json(await updatePost(c.var.db, id, input));
  })
  .delete("/blog/posts/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    await deletePost(c.var.db, id);
    return c.body(null, 204);
  })
  .get("/blog/categories", async (c) => c.json(await listAdminCategories(c.var.db)))
  .post("/blog/categories", async (c) => {
    const input = parseInput(categoryInputSchema, await body(c));
    return c.json(await saveCategory(c.var.db, input), 201);
  })
  .put("/blog/categories/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(categoryInputSchema, await body(c));
    return c.json(await saveCategory(c.var.db, input, id));
  })
  .delete("/blog/categories/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    await deleteCategory(c.var.db, id);
    return c.body(null, 204);
  })

  // -------------------------------------------------------------------------
  // Mensajes de contacto
  // -------------------------------------------------------------------------
  .get("/messages", async (c) => {
    const query = parseInput(adminMessagesQuerySchema, c.req.query());
    return c.json(await listMessages(c.var.db, query));
  })
  .patch("/messages/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    const input = parseInput(messageUpdateSchema, await body(c));
    return c.json(await updateMessage(c.var.db, id, input));
  })
  .delete("/messages/:id", async (c) => {
    const { id } = parseInput(idParam, c.req.param());
    await deleteMessage(c.var.db, id);
    return c.body(null, 204);
  });
