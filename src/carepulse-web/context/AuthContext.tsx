"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { loginRequest, logoutRequest, registerRequest, refreshSession } from "@/lib/api";
import {
  clearSession,
  clinicIdFromJwt,
  clinicNameFromJwt,
  clinicTimeZoneFromJwt,
  decodeJwt,
  emailFromJwt,
  isTokenExpired,
  persistSession,
  readRefreshFromStorage,
  readTokenFromStorage,
  readUserFromStorage,
  roleFromJwt,
  type AuthUser,
} from "@/lib/auth-storage";
import type { LoginCredentials, RegisterData } from "@/lib/types";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  updateSessionUser: (next: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toAuthUser(
  response: {
    email: string;
    role: string;
    fullName: string;
    clinicId?: string;
    clinicName?: string;
    clinicTimeZone?: string;
  },
  token: string,
): AuthUser {
  const payload = decodeJwt(token);
  return {
    email: response.email || emailFromJwt(payload ?? {}) || "",
    role: response.role || roleFromJwt(payload ?? {}) || "Patient",
    fullName: response.fullName || response.email,
    clinicId: response.clinicId || clinicIdFromJwt(payload ?? {}),
    clinicName: response.clinicName || clinicNameFromJwt(payload ?? {}),
    clinicTimeZone:
      response.clinicTimeZone || clinicTimeZoneFromJwt(payload ?? {}) || "America/New_York",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const storedToken = readTokenFromStorage();
    const storedUser = readUserFromStorage();
    const refreshToken = readRefreshFromStorage();

    if (storedToken && !isTokenExpired(storedToken)) {
      const payload = decodeJwt(storedToken);
      setToken(storedToken);
      setUser({
        email: storedUser?.email || emailFromJwt(payload ?? {}) || "",
        role: storedUser?.role || roleFromJwt(payload ?? {}) || "Patient",
        fullName: storedUser?.fullName || emailFromJwt(payload ?? {}) || "CarePulse User",
        clinicId: storedUser?.clinicId || clinicIdFromJwt(payload ?? {}),
        clinicName: storedUser?.clinicName || clinicNameFromJwt(payload ?? {}),
        clinicTimeZone:
          clinicTimeZoneFromJwt(payload ?? {}) || storedUser?.clinicTimeZone || "America/New_York",
      });
      setIsLoading(false);
      return;
    }

    if (refreshToken) {
      try {
        const response = await refreshSession(refreshToken);
        const nextUser = toAuthUser(response, response.token);
        persistSession(response.token, nextUser, response.refreshToken);
        setToken(response.token);
        setUser(nextUser);
        setIsLoading(false);
        return;
      } catch {
        clearSession();
      }
    } else if (storedToken || storedUser) {
      clearSession();
    }

    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void hydrate();
    });

    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
    };

    const onRefreshed = () => {
      void hydrate();
    };

    window.addEventListener("carepulse:unauthorized", onUnauthorized);
    window.addEventListener("carepulse:session-refreshed", onRefreshed);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("carepulse:unauthorized", onUnauthorized);
      window.removeEventListener("carepulse:session-refreshed", onRefreshed);
    };
  }, [hydrate]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await loginRequest(credentials);
    const nextUser = toAuthUser(response, response.token);
    persistSession(response.token, nextUser, response.refreshToken);
    setToken(response.token);
    setUser(nextUser);
  }, []);

  const register = useCallback(async (data: RegisterData) => {
    const response = await registerRequest(data);
    const nextUser = toAuthUser(response, response.token);
    persistSession(response.token, nextUser, response.refreshToken);
    setToken(response.token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    const refreshToken = readRefreshFromStorage();
    clearSession();
    setToken(null);
    setUser(null);
    if (refreshToken) {
      void logoutRequest(refreshToken).catch(() => undefined);
    }
  }, []);

  const updateSessionUser = useCallback((next: Partial<AuthUser>) => {
    setUser((current) => {
      if (!current) return current;
      const merged = { ...current, ...next };
      const storedToken = readTokenFromStorage();
      if (storedToken) {
        persistSession(storedToken, merged);
      }
      return merged;
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      register,
      logout,
      updateSessionUser,
    }),
    [user, token, isLoading, login, register, logout, updateSessionUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
