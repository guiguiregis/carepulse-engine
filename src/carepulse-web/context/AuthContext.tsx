"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { loginRequest, registerRequest } from "@/lib/api";
import {
  clearSession,
  clinicIdFromJwt,
  clinicNameFromJwt,
  decodeJwt,
  emailFromJwt,
  isTokenExpired,
  persistSession,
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
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrate = useCallback(() => {
    const storedToken = readTokenFromStorage();
    const storedUser = readUserFromStorage();

    if (!storedToken || isTokenExpired(storedToken)) {
      clearSession();
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    const payload = decodeJwt(storedToken);
    setToken(storedToken);
    setUser(
      storedUser ?? {
        email: emailFromJwt(payload ?? {}) ?? "",
        role: roleFromJwt(payload ?? {}) ?? "Patient",
        fullName: emailFromJwt(payload ?? {}) ?? "CarePulse User",
        clinicId: clinicIdFromJwt(payload ?? {}),
        clinicName: clinicNameFromJwt(payload ?? {}),
      },
    );
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => hydrate());

    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
    };

    window.addEventListener("carepulse:unauthorized", onUnauthorized);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("carepulse:unauthorized", onUnauthorized);
    };
  }, [hydrate]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await loginRequest(credentials);
    const nextUser = toAuthUser(response, response.token);
    persistSession(response.token, nextUser);
    setToken(response.token);
    setUser(nextUser);
  }, []);

  const register = useCallback(async (data: RegisterData) => {
    const response = await registerRequest(data);
    const nextUser = toAuthUser(response, response.token);
    persistSession(response.token, nextUser);
    setToken(response.token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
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
