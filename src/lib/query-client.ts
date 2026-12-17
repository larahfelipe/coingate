import { isServer, QueryClient } from '@tanstack/react-query';

import { ApiError } from './api-client';

const NON_RETRYABLE_STATUSES = new Set([400, 404, 429, 503]);

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 120_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (
            error instanceof ApiError &&
            NON_RETRYABLE_STATUSES.has(error.status)
          ) {
            return false;
          }
          return failureCount < 1;
        },
      },
    },
  });

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = () => {
  if (isServer) return createQueryClient();
  return (browserQueryClient ??= createQueryClient());
};
