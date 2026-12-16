/** Cliente del panel de administración. La sesión viaja en una cookie HttpOnly del mismo origen. */
import {
  adminAppointmentSchema,
  type AdminAppointmentsQuery,
  adminCategorySchema,
  adminExceptionSchema,
  adminMessageSchema,
  type AdminMessagesQuery,
  adminPostListItemSchema,
  adminPostSchema,
  adminTherapistListItemSchema,
  adminTherapistSchema,
  adminUserSchema,
  type AppointmentUpdate,
  type AvailabilityInput,
  type CategoryInput,
  dashboardSchema,
  type ExceptionInput,
  type LoginInput,
  type MessageUpdate,
  paginatedSchema,
  type PostInput,
  type TherapistInput,
} from "@centro-agatha/shared";
import { z } from "zod";
import { request, toQueryString } from "../lib/api";

const BASE = "/api/admin";
const none = z.null();

const send = <T extends z.ZodType>(method: string, path: string, schema: T, body?: unknown) =>
  request(`${BASE}${path}`, schema, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const get = <T extends z.ZodType>(path: string, schema: T, signal?: AbortSignal) =>
  request(`${BASE}${path}`, schema, { signal });

export const adminApi = {
  login: (input: LoginInput) => send("POST", "/auth/login", adminUserSchema, input),
  logout: () => send("POST", "/auth/logout", none, {}),
  me: (signal?: AbortSignal) => get("/auth/me", adminUserSchema, signal),

  dashboard: (signal?: AbortSignal) => get("/dashboard", dashboardSchema, signal),

  appointments: (query: AdminAppointmentsQuery, signal?: AbortSignal) =>
    get(
      `/appointments${toQueryString({ ...query })}`,
      paginatedSchema(adminAppointmentSchema),
      signal,
    ),
  updateAppointment: (id: string, input: AppointmentUpdate) =>
    send("PATCH", `/appointments/${id}`, adminAppointmentSchema, input),

  therapists: (signal?: AbortSignal) =>
    get("/therapists", z.array(adminTherapistListItemSchema), signal),
  therapist: (id: string, signal?: AbortSignal) =>
    get(`/therapists/${encodeURIComponent(id)}`, adminTherapistSchema, signal),
  createTherapist: (input: TherapistInput) =>
    send("POST", "/therapists", adminTherapistSchema, input),
  updateTherapist: (id: string, input: TherapistInput) =>
    send("PUT", `/therapists/${id}`, adminTherapistSchema, input),
  saveAvailability: (id: string, input: AvailabilityInput) =>
    send("PUT", `/therapists/${id}/availability`, adminTherapistSchema, input),
  addException: (id: string, input: ExceptionInput) =>
    send(
      "POST",
      `/therapists/${id}/exceptions`,
      z.object({ exception: adminExceptionSchema, conflicts: z.number().int() }),
      input,
    ),
  deleteException: (id: string, exceptionId: string) =>
    send("DELETE", `/therapists/${id}/exceptions/${exceptionId}`, none),

  posts: (signal?: AbortSignal) => get("/blog/posts", z.array(adminPostListItemSchema), signal),
  post: (id: string, signal?: AbortSignal) =>
    get(`/blog/posts/${encodeURIComponent(id)}`, adminPostSchema, signal),
  createPost: (input: PostInput) => send("POST", "/blog/posts", adminPostSchema, input),
  updatePost: (id: string, input: PostInput) =>
    send("PUT", `/blog/posts/${id}`, adminPostSchema, input),
  deletePost: (id: string) => send("DELETE", `/blog/posts/${id}`, none),

  categories: (signal?: AbortSignal) =>
    get("/blog/categories", z.array(adminCategorySchema), signal),
  saveCategory: (input: CategoryInput, id?: string) =>
    id
      ? send("PUT", `/blog/categories/${id}`, adminCategorySchema, input)
      : send("POST", "/blog/categories", adminCategorySchema, input),
  deleteCategory: (id: string) => send("DELETE", `/blog/categories/${id}`, none),

  messages: (query: AdminMessagesQuery, signal?: AbortSignal) =>
    get(`/messages${toQueryString({ ...query })}`, paginatedSchema(adminMessageSchema), signal),
  updateMessage: (id: string, input: MessageUpdate) =>
    send("PATCH", `/messages/${id}`, adminMessageSchema, input),
  deleteMessage: (id: string) => send("DELETE", `/messages/${id}`, none),
};
