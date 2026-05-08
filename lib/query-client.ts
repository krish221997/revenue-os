import { QueryClient } from "@tanstack/react-query";

/**
 * Singleton-style QueryClient builder. Called inside <QueryProvider /> so
 * each browser tab keeps its own client (important for SSR + hydration).
 */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
