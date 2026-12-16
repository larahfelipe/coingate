export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type QueryValue = string | number | null | undefined;

export async function fetchApi<T>(
  path: string,
  query: Record<string, QueryValue> = {},
  signal?: AbortSignal,
): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }

  const search = params.size ? `?${params}` : '';
  const response = await fetch(`${path}${search}`, {
    signal,
    headers: { accept: 'application/json' },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: unknown;
    } | null;
    const message =
      typeof body?.error === 'string' && body.error.trim()
        ? body.error
        : `Request failed with HTTP ${response.status}`;
    throw new ApiError(response.status, message);
  }

  return response.json() as Promise<T>;
}
