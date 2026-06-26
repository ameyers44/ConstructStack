import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { api, registerTokenCallbacks, type ApiResponse } from "~/lib/api";

// ─── Types ────────────────────────────────────────────────────

type CompanyRole = "admin" | "manager" | "employee";

export interface User {
  id: string;
  email: string;
  name: string;
  role: CompanyRole;
  companyId: string;
  companyName?: string;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

interface RefreshResponse {
  accessToken: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

// ─── Storage keys ─────────────────────────────────────────────

const STORAGE_KEYS = {
  ACCESS_TOKEN: "cs_access_token",
  REFRESH_TOKEN: "cs_refresh_token",
  USER: "cs_user",
} as const;

// ─── Helpers ──────────────────────────────────────────────────

function getStoredAccessToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
}

function getStoredRefreshToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
}

function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function clearStoredAuth() {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
}

function storeAuth(accessToken: string, refreshToken: string, user: User) {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
}

// ─── Context ──────────────────────────────────────────────────

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getStoredUser);
  const [isLoading, setIsLoading] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);

  // ── Token refresh logic ─────────────────────────────────

  const attemptTokenRefresh = useCallback(async (): Promise<string | null> => {
    const refreshToken = getStoredRefreshToken();
    if (!refreshToken) return null;

    try {
      const res = await fetch(
        `${
          import.meta.env.VITE_API_BASE ?? "http://localhost:3001"
        }/api/auth/refresh`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        },
      );

      if (!res.ok) {
        clearStoredAuth();
        setUser(null);
        return null;
      }

      const data = (await res.json()) as RefreshResponse;
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
      return data.accessToken;
    } catch {
      clearStoredAuth();
      setUser(null);
      return null;
    }
  }, []);

  // Register token callbacks with the API client on mount
  useEffect(() => {
    registerTokenCallbacks(getStoredAccessToken, attemptTokenRefresh);
  }, [attemptTokenRefresh]);

  // ── Verify stored session on mount ───────────────────────

  useEffect(() => {
    const storedUser = getStoredUser();
    const storedToken = getStoredAccessToken();

    if (!storedUser || !storedToken) {
      clearStoredAuth();
      setUser(null);
      setIsLoading(false);
      return;
    }

    // Verify the token is still valid by calling a lightweight endpoint
    // If it fails, try a refresh
    const verify = async () => {
      const res = await api.get<{ status: string }>("/api/health");
      if (res.ok) {
        setUser(storedUser);
        setIsLoading(false);
        return;
      }

      // Token might be expired — try refreshing
      const newToken = await attemptTokenRefresh();
      if (newToken) {
        setUser(storedUser);
      } else {
        clearStoredAuth();
        setUser(null);
      }
      setIsLoading(false);
    };

    verify();
  }, [attemptTokenRefresh]);

  // ── Login ────────────────────────────────────────────────

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    setLoginError(null);

    try {
      const res = await api.post<LoginResponse>("/api/auth/login", {
        email,
        password,
      });

      if (!res.ok || !res.data) {
        setLoginError(res.error ?? "Login failed. Please try again.");
        setIsLoading(false);
        return;
      }

      const { accessToken, refreshToken, user: userData } = res.data;
      storeAuth(accessToken, refreshToken, userData);
      setUser(userData);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Unable to connect to server",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Logout ───────────────────────────────────────────────

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();

    // Attempt to revoke the refresh token on the server (best-effort)
    if (refreshToken) {
      await api.post("/api/auth/logout", { refreshToken }).catch(() => {
        // Silently ignore — local cleanup is what matters
      });
    }

    clearStoredAuth();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        loginError,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}