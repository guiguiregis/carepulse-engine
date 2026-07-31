import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { clearSession, readTokenFromStorage } from "@/lib/auth-storage";
import type {
  Appointment,
  AuthResponse,
  CreateAppointmentRequest,
  LoginCredentials,
  RegisterData,
  UserSummary,
} from "@/lib/types";

export interface ApiErrorPayload {
  traceId?: string;
  message?: string;
  detail?: string | null;
  statusCode?: number;
  title?: string;
  errors?: Record<string, string[]>;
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

export async function loginRequest(credentials: LoginCredentials) {
  const { data } = await api.post<AuthResponse>("/auth/login", credentials);
  return data;
}

export async function registerRequest(data: RegisterData) {
  const { data: response } = await api.post<AuthResponse>("/auth/register", data);
  return response;
}

export async function getAppointments(): Promise<Appointment[]> {
  const { data } = await api.get<Appointment[]>("/appointments");
  return data;
}

export async function createAppointment(
  payload: CreateAppointmentRequest,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>("/appointments", payload);
  return data;
}

export async function getUsers(): Promise<UserSummary[]> {
  const { data } = await api.get<UserSummary[]>("/users");
  return data;
}

/** Normalize Axios / unknown errors for UI consumers. */
export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const payload = error.response?.data;
    const validation = payload?.errors
      ? Object.values(payload.errors).flat().filter(Boolean)
      : [];

    if (validation.length > 0) {
      return validation.join(" ");
    }

    return (
      payload?.detail ||
      payload?.message ||
      payload?.title ||
      error.message ||
      "An unexpected API error occurred."
    );
  }

  if (error instanceof Error) return error.message;
  return "An unexpected API error occurred.";
}

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = readTokenFromStorage();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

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
