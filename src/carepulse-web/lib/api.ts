import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { clearSession, readTokenFromStorage } from "@/lib/auth-storage";
import type {
  Appointment,
  AuditLog,
  AuthResponse,
  CreateAppointmentDto,
  UpdateAppointmentDto,
  CreatePatientDto,
  LoginCredentials,
  AppNotification,
  ChangePasswordDto,
  PagedResult,
  Patient,
  RegisterData,
  UpdatePatientDto,
  UpdateProfileDto,
  UserProfile,
  UserSettings,
  UserSummary,
  SearchResults,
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
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5050/api";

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

export async function getAppointments(
  page = 1,
  pageSize = 25,
): Promise<PagedResult<Appointment>> {
  const { data } = await api.get<PagedResult<Appointment>>("/appointments", {
    params: { page, pageSize },
  });
  return data;
}

export async function createAppointment(
  payload: CreateAppointmentDto,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>("/appointments", payload);
  return data;
}

export async function cancelAppointment(id: string): Promise<Appointment> {
  const { data } = await api.post<Appointment>(`/appointments/${id}/cancel`);
  return data;
}

export async function updateAppointment(
  id: string,
  payload: UpdateAppointmentDto,
): Promise<Appointment> {
  const { data } = await api.put<Appointment>(`/appointments/${id}`, payload);
  return data;
}

export async function getUsers(): Promise<UserSummary[]> {
  const { data } = await api.get<UserSummary[]>("/users");
  return data;
}

export async function getPatients(
  search?: string,
  page = 1,
  pageSize = 25,
): Promise<PagedResult<Patient>> {
  const { data } = await api.get<PagedResult<Patient>>("/patients", {
    params: {
      page,
      pageSize,
      ...(search?.trim() ? { search: search.trim() } : {}),
    },
  });
  return data;
}

export async function getPatientById(id: string): Promise<Patient> {
  const { data } = await api.get<Patient>(`/patients/${id}`);
  return data;
}

export async function createPatient(payload: CreatePatientDto): Promise<Patient> {
  const { data } = await api.post<Patient>("/patients", payload);
  return data;
}

export async function updatePatient(
  id: string,
  payload: UpdatePatientDto,
): Promise<Patient> {
  const { data } = await api.put<Patient>(`/patients/${id}`, payload);
  return data;
}

export async function deletePatient(id: string): Promise<void> {
  await api.delete(`/patients/${id}`);
}

export async function getAuditLogs(params?: {
  page?: number;
  pageSize?: number;
}): Promise<PagedResult<AuditLog>> {
  const { data } = await api.get<PagedResult<AuditLog>>("/auditlogs", {
    params: {
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 100,
    },
  });
  return data;
}

export async function getMyProfile(): Promise<UserProfile> {
  const { data } = await api.get<UserProfile>("/users/me");
  return data;
}

export async function updateMyProfile(
  payload: UpdateProfileDto,
): Promise<UserProfile> {
  const { data } = await api.put<UserProfile>("/users/me", payload);
  return data;
}

export async function changeMyPassword(
  payload: ChangePasswordDto,
): Promise<void> {
  await api.put("/users/me/password", payload);
}

export async function getNotifications(): Promise<AppNotification[]> {
  const { data } = await api.get<AppNotification[]>("/notifications");
  return data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const { data } = await api.get<{ count: number }>("/notifications/unread-count");
  return data.count;
}

export async function markNotificationRead(
  id: string,
): Promise<AppNotification> {
  const { data } = await api.put<AppNotification>(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.put("/notifications/read-all");
}

export async function getUserSettings(): Promise<UserSettings> {
  const { data } = await api.get<UserSettings>("/users/me/settings");
  return data;
}

export async function updateUserSettings(
  payload: UserSettings,
): Promise<UserSettings> {
  const { data } = await api.put<UserSettings>("/users/me/settings", payload);
  return data;
}

export async function searchClinic(query: string): Promise<SearchResults> {
  const { data } = await api.get<SearchResults>("/search", {
    params: { q: query },
  });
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
