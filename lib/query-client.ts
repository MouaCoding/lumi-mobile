import { QueryClient, QueryCache, MutationCache } from "@tanstack/react-query";
import * as Sentry from "@sentry/react-native";

export const queryClient = new QueryClient({
  // Surface otherwise-silent server failures to Sentry. Screens still render
  // their own error/empty states; these hooks only make the failures observable.
  queryCache: new QueryCache({
    onError: (error) => Sentry.captureException(error),
  }),
  mutationCache: new MutationCache({
    onError: (error) => Sentry.captureException(error),
  }),
  defaultOptions: {
    queries: {
      // Tab switches re-mount screens; a 5-min stale window means the second
      // visit hits cache instead of round-tripping to Supabase.
      staleTime: 1000 * 60 * 5,
      // Keep evicted data around for 30 min so back-navigation is instant.
      gcTime: 1000 * 60 * 30,
      // One retry is enough on mobile — a second retry just delays the
      // user-visible error by another ~1s on flaky networks.
      retry: 1,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
      refetchOnWindowFocus: false,
      refetchOnReconnect: "always",
    },
  },
});
