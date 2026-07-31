import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import type {
  Appointment,
  AuthResponse,
  CreateAppointmentRequest,
  UserSummary,
} from "@/lib/types";

const TOKEN_KEY = "carepulse.accessToken";
const USER_KEY = "carepulse.user";

export interface ApiErrorPayload {
  traceId?: string;
  message?: string;
  detail?: string | null;
  statusCode?: number;
}

/** Base URL: env override, else local CarePulse.Api launch profile. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function setAccessToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getAccessToken(): string | null {
  return readToken();
}

/**
 * Ensures a JWT exists for local development by logging in as the seeded admin
 * when no token is present. Production UIs should replace this with a real login flow.
 */
export async function ensureAuthenticated(): Promise<void> {
  if (readToken()) return;

  const { data } = await api.post<AuthResponse>("/auth/login", {
    email: "admin@carepulse.local",
    password: "ChangeMe_Admin!234",
  });

  setAccessToken(data.accessToken);
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({
      userId: data.userId,
      email: data.email,
      role: data.role,
      fullName: data.fullName,
    }),
  );
}

export async function getAppointments(): Promise<Appointment[]> {
  await ensureAuthenticated();
  const { data } = await api.get<Appointment[]>("/appointments");
  return data;
}

export async function createAppointment(
  payload: CreateAppointmentRequest,
): Promise<Appointment> {
  await ensureAuthenticated();
  const { data } = await api.post<Appointment>("/appointments", payload);
  return data;
}

export async function getUsers(): Promise<UserSummary[]> {
  await ensureAuthenticated();
  const { data } = await api.get<UserSummary[]>("/users");
  return data;
}

/** Normalize Axios / unknown errors for UI consumers. */
export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const payload = error.response?.data;
    return (
      payload?.detail ||
      payload?.message ||
      error.message ||
      "An unexpected API error occurred."
    );
  }

  if (error instanceof Error) return error.message;
  return "An unexpected API error occurred.";
}

// ---------------------------------------------------------------------------
// Request interceptor — attach Bearer JWT from localStorage
// ---------------------------------------------------------------------------
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = readToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

// ---------------------------------------------------------------------------
// Response interceptor — global error handling
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const status = error.response?.status;
    const message = getApiErrorMessage(error);

    if (typeof window !== "undefined") {
      if (status === 401) {
        clearSession();
        window.dispatchEvent(new CustomEvent("carepulse:unauthorized"));
        window.dispatchEvent(
          new CustomEvent("carepulse:api-error", {
            detail: { status, message, type: "unauthorized" },
          }),
        );
      } else if (status === 403) {
        window.dispatchEvent(
          new CustomEvent("carepulse:api-error", {
            detail: { status, message, type: "forbidden" },
          }),
        );
      } else if (status && status >= 500) {
        window.dispatchEvent(
          new CustomEvent("carepulse:api-error", {
            detail: { status, message, type: "server" },
          }),
        );
      } else if (!error.response) {
        window.dispatchEvent(
          new CustomEvent("carepulse:api-error", {
            detail: { status: 0, message, type: "network" },
          }),
        );
      }

      if (process.env.NODE_ENV === "development") {
        console.error("[CarePulse API]", status ?? "NETWORK", message, error);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
