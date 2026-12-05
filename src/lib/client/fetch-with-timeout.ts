export const DEFAULT_FETCH_TIMEOUT_MS = 20_000;

export function buildSessionExpiredLoginUrl(
  currentPathWithSearch: string,
): string {
  const safeNext =
    currentPathWithSearch.startsWith("/") &&
    !currentPathWithSearch.startsWith("//")
      ? currentPathWithSearch
      : "";

  return safeNext
    ? `/login?next=${encodeURIComponent(safeNext)}&error=session_expired`
    : "/login?error=session_expired";
}

export interface FetchWithTimeoutOptions extends RequestInit {
  timeoutMs?: number;
  redirectOnUnauthorized?: boolean;
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  options: FetchWithTimeoutOptions = {},
): Promise<Response> {
  const {
    timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
    redirectOnUnauthorized = false,
    signal: externalSignal,
    ...fetchInit
  } = options;

  const controller = new AbortController();
  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timerId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(input, {
      ...fetchInit,
      signal: controller.signal,
    });

    if (
      redirectOnUnauthorized &&
      res.status === 401 &&
      typeof window !== "undefined"
    ) {
      window.location.assign(
        buildSessionExpiredLoginUrl(
          `${window.location.pathname}${window.location.search}`,
        ),
      );
    }

    return res;
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export function staffFetch(
  input: RequestInfo | URL,
  options: Omit<FetchWithTimeoutOptions, "redirectOnUnauthorized"> = {},
): Promise<Response> {
  return fetchWithTimeout(input, {
    ...options,
    redirectOnUnauthorized: true,
  });
}
