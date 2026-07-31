export type AppointmentStatus =
  | "Scheduled"
  | "Confirmed"
  | "InProgress"
  | "Completed"
  | "Cancelled"
  | "NoShow"
  | string;

export interface Appointment {
  id: string;
  patientId: string;
  practitionerId: string;
  patientName?: string | null;
  practitionerName?: string | null;
  scheduledAt: string;
  durationMinutes: number;
  endsAt: string;
  status: AppointmentStatus;
  notes?: string | null;
  createdAt: string;
}

export interface CreateAppointmentRequest {
  patientId: string;
  practitionerId: string;
  scheduledAt: string;
  durationMinutes: number;
  notes?: string;
}

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  email: string;
  role: string;
  fullName: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export type RegisterRole = "Practitioner" | "Admin" | "Patient";

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: RegisterRole;
}
