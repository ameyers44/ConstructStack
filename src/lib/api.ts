// Base API client for ConstructStack backend communication.
// All API calls flow through here so we can add auth headers,
// error handling, request retry on 401 (token refresh), and logging.

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:3001";

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  ok: boolean;
}

// Token management — the auth module registers these callbacks so the API
// client can refresh tokens transparently when it receives a 401.
type TokenGetter = () => string | null;
type RefreshFn = () => Promise<string | null>;

let getAccessToken: TokenGetter = () => null;
let refreshTokens: RefreshFn = async () => null;

export function registerTokenCallbacks(
  getter: TokenGetter,
  refresher: RefreshFn,
) {
  getAccessToken = getter;
  refreshTokens = refresher;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    isRetry = false,
  ): Promise<ApiResponse<T>> {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      const token = getAccessToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      // On 401, attempt token refresh once and retry the original request
      if (res.status === 401 && !isRetry) {
        const newToken = await refreshTokens();
        if (newToken) {
          return this.request<T>(method, path, body, true);
        }
        // Refresh failed — clear auth and let the caller handle it
        return { data: null, error: "Session expired. Please sign in again.", ok: false };
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        const message =
          errBody?.message ?? errBody?.error ?? `Request failed with status ${res.status}`;
        return { data: null, error: message, ok: false };
      }

      // Handle 204 No Content (e.g., logout)
      if (res.status === 204) {
        return { data: null as unknown as T, error: null, ok: true };
      }

      const data = (await res.json()) as T;
      return { data, error: null, ok: true };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "Unknown network error",
        ok: false,
      };
    }
  }

  get<T>(path: string) {
    return this.request<T>("GET", path);
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>("POST", path, body);
  }

  put<T>(path: string, body?: unknown) {
    return this.request<T>("PUT", path, body);
  }

  patch<T>(path: string, body?: unknown) {
    return this.request<T>("PATCH", path, body);
  }

  delete<T>(path: string) {
    return this.request<T>("DELETE", path);
  }
}

export const api = new ApiClient(API_BASE);
export { API_BASE };