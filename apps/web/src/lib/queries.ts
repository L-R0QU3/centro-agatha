import type { Modality, TherapistFilters } from "@centro-agatha/shared";
import { keepPreviousData, QueryClient, useQuery } from "@tanstack/react-query";
import { api, ApiRequestError } from "./api";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        // No reintentar errores 4xx (p. ej. un perfil que no existe)
        retry: (failureCount, error) =>
          !(error instanceof ApiRequestError && error.status < 500) && failureCount < 2,
      },
    },
  });
}

export const queryKeys = {
  center: ["center"] as const,
  topics: ["topics"] as const,
  therapists: (filters: TherapistFilters) => ["therapists", filters] as const,
  therapist: (slug: string) => ["therapist", slug] as const,
  testimonials: ["testimonials"] as const,
};

export const useCenter = () =>
  useQuery({
    queryKey: queryKeys.center,
    queryFn: ({ signal }) => api.center(signal),
    staleTime: Infinity,
  });

export const useTopics = () =>
  useQuery({
    queryKey: queryKeys.topics,
    queryFn: ({ signal }) => api.topics(signal),
    staleTime: Infinity,
  });

export const useTherapists = (filters: TherapistFilters = {}) =>
  useQuery({
    queryKey: queryKeys.therapists(filters),
    queryFn: ({ signal }) => api.therapists(filters, signal),
    // Mantiene la lista anterior mientras llega la filtrada (sin parpadeos)
    placeholderData: keepPreviousData,
  });

export const useTherapist = (slug: string) =>
  useQuery({
    queryKey: queryKeys.therapist(slug),
    queryFn: ({ signal }) => api.therapist(slug, signal),
  });

export const useTestimonials = () =>
  useQuery({
    queryKey: queryKeys.testimonials,
    queryFn: ({ signal }) => api.testimonials(signal),
  });

export const useSlots = (slug: string | undefined, modality: Modality | undefined) =>
  useQuery({
    queryKey: ["slots", slug, modality] as const,
    queryFn: ({ signal }) => api.slots(slug ?? "", { modality, days: 14 }, signal),
    enabled: Boolean(slug && modality),
    staleTime: 30_000,
  });

export const useBlogCategories = () =>
  useQuery({
    queryKey: ["blog-categories"],
    queryFn: ({ signal }) => api.blogCategories(signal),
  });

export const useBlogPosts = (category: string | undefined, page: number) =>
  useQuery({
    queryKey: ["blog-posts", category, page] as const,
    queryFn: ({ signal }) => api.blogPosts({ category, page, pageSize: 6 }, signal),
    placeholderData: keepPreviousData,
  });

export const useBlogPost = (slug: string) =>
  useQuery({
    queryKey: ["blog-post", slug],
    queryFn: ({ signal }) => api.blogPost(slug, signal),
  });
