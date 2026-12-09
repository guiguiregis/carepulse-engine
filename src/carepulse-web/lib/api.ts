import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import {
  clearSession,
  persistSession,
  readRefreshFromStorage,
  readTokenFromStorage,
} from "@/lib/auth-storage";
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
  PatientFile,
  PractitionerSummary,
  PractitionerDetail,
  DoctorReview,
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

/** Auth calls that must not recurse through the 401 refresh interceptor. */
const bareApi = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let refreshInFlight: Promise<AuthResponse> | null = null;

function refreshOnce(refreshToken: string) {
  if (!refreshInFlight) {
    refreshInFlight = bareApi
      .post<AuthResponse>("/auth/refresh", { refreshToken })
      .then((response) => response.data)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function loginRequest(credentials: LoginCredentials) {
  const { data } = await api.post<AuthResponse>("/auth/login", credentials);
  return data;
}

export async function registerRequest(data: RegisterData) {
  const { data: response } = await api.post<AuthResponse>("/auth/register", data);
  return response;
}

export async function logoutRequest(refreshToken: string) {
  await bareApi.post("/auth/logout", { refreshToken });
}

export function refreshSession(refreshToken: string) {
  return refreshOnce(refreshToken);
}

export async function getAppointments(params?: {
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
  practitionerId?: string;
  patientId?: string;
}): Promise<PagedResult<Appointment>> {
  const { data } = await api.get<PagedResult<Appointment>>("/appointments", {
    params: {
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 25,
      from: params?.from,
      to: params?.to,
      practitionerId: params?.practitionerId,
      patientId: params?.patientId,
    },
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

export async function getPractitioners(): Promise<PractitionerSummary[]> {
  const { data } = await api.get<PractitionerSummary[]>("/practitioners");
  return data;
}

export async function getPractitioner(id: string): Promise<PractitionerDetail> {
  const { data } = await api.get<PractitionerDetail>(`/practitioners/${id}`);
  return data;
}

export async function saveDoctorReview(
  id: string,
  payload: { rating: number; note: string },
): Promise<DoctorReview> {
  const { data } = await api.put<DoctorReview>(`/practitioners/${id}/review`, payload);
  return data;
}

export async function getMyChart(): Promise<Patient> {
  const { data } = await api.get<Patient>("/patients/me");
  return data;
}

export async function updateMyChart(payload: UpdatePatientDto): Promise<Patient> {
  const { data } = await api.put<Patient>("/patients/me", payload);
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

export async function getPatientFiles(patientId: string): Promise<PatientFile[]> {
  const { data } = await api.get<PatientFile[]>(`/patients/${patientId}/files`);
  return data;
}

export async function uploadPatientFile(patientId: string, file: File): Promise<PatientFile> {
  const body = new FormData();
  body.append("file", file);
  const { data } = await api.post<PatientFile>(`/patients/${patientId}/files`, body, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60_000,
  });
  return data;
}

export async function deletePatientFile(patientId: string, fileId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/files/${fileId}`);
}

export async function downloadPatientFile(
  patientId: string,
  fileId: string,
  fileName: string,
): Promise<void> {
  const { data } = await api.get<Blob>(`/patients/${patientId}/files/${fileId}`, {
    responseType: "blob",
  });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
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

    const url = error.config?.url ?? "";
    const isCredentialCall =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/register") ||
      url.includes("/auth/logout");
    const config = error.config as RetryConfig | undefined;

    if (
      typeof window !== "undefined" &&
      status === 401 &&
      config &&
      !config._retry &&
      !isCredentialCall
    ) {
      const refreshToken = readRefreshFromStorage();
      if (refreshToken) {
        config._retry = true;
        return refreshOnce(refreshToken)
          .then((session) => {
            persistSession(
              session.token,
              {
                email: session.email,
                role: session.role,
                fullName: session.fullName,
                clinicId: session.clinicId,
                clinicName: session.clinicName,
                clinicTimeZone: session.clinicTimeZone,
              },
              session.refreshToken,
            );
            window.dispatchEvent(new CustomEvent("carepulse:session-refreshed"));
            config.headers.Authorization = `Bearer ${session.token}`;
            return api(config);
          })
          .catch((refreshError: unknown) => {
            clearSession();
            window.dispatchEvent(new CustomEvent("carepulse:unauthorized"));
            return Promise.reject(refreshError);
          });
      }
    }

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
