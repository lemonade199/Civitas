// API-ready HTTP client for CIVITAS Frontend.
// When VITE_API_BASE_URL is set, requests are routed to the remote REST backend
// with automatic Bearer token injection and normalized error handling.

export interface ApiErrorPayload {
  status: number;
  message: string;
  code?: string;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = payload.status;
    this.code = payload.code;
  }
}

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");

export function isRemoteApiEnabled(): boolean {
  return API_BASE_URL.length > 0;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  if (!isRemoteApiEnabled()) {
    throw new ApiClientError({
      status: 0,
      code: "LOCAL_REPOSITORY_MODE",
      message: "Backend URL belum dikonfigurasi; menggunakan penyimpanan lokal.",
    });
  }

  const { token, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has("Content-Type") && !(rest.body instanceof FormData)) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const response = await fetch(url, {
    ...rest,
    headers: mergedHeaders,
  });

  if (!response.ok) {
    let message = `Permintaan gagal (${response.status})`;
    let code: string | undefined;
    try {
      const body = await response.json();
      if (typeof body?.message === "string") message = body.message;
      if (typeof body?.code === "string") code = body.code;
    } catch {
      // Non-JSON error body
    }
    throw new ApiClientError({ status: response.status, message, code });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
