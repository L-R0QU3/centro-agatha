import { useQuery } from "@tanstack/react-query";
import { ApiRequestError } from "../lib/api";
import { adminApi } from "./api";

export const adminKeys = {
  me: ["admin", "me"] as const,
  dashboard: ["admin", "dashboard"] as const,
  appointments: ["admin", "appointments"] as const,
  therapists: ["admin", "therapists"] as const,
  therapist: (id: string) => ["admin", "therapist", id] as const,
  posts: ["admin", "posts"] as const,
  post: (id: string) => ["admin", "post", id] as const,
  categories: ["admin", "categories"] as const,
  messages: ["admin", "messages"] as const,
};

/** Sesión actual. Un 401 no se reintenta: significa "no hay sesión". */
export const useAdminMe = () =>
  useQuery({
    queryKey: adminKeys.me,
    queryFn: ({ signal }) => adminApi.me(signal),
    retry: false,
    staleTime: 5 * 60_000,
  });

export const useDashboard = () =>
  useQuery({
    queryKey: adminKeys.dashboard,
    queryFn: ({ signal }) => adminApi.dashboard(signal),
    staleTime: 15_000,
  });

export const isUnauthenticated = (error: unknown) =>
  error instanceof ApiRequestError && error.status === 401;
