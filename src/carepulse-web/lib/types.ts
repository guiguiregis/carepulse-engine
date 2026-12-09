export type AppointmentStatus =
  | "Pending"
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
  patientFirstName?: string | null;
  patientLastName?: string | null;
  patientEmail?: string | null;
  patientName?: string | null;
  practitionerName?: string | null;
  appointmentDate: string;
  scheduledAt: string;
  durationMinutes: number;
  endsAt: string;
  status: AppointmentStatus;
  reason?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface CreateAppointmentDto {
  patientId: string;
  practitionerId: string;
  appointmentDate: string;
  reason?: string;
  status?: AppointmentStatus;
  notes?: string;
  durationMinutes?: number;
}

export interface UpdateAppointmentDto {
  appointmentDate?: string;
  status?: AppointmentStatus;
  reason?: string;
  notes?: string;
  durationMinutes?: number;
  practitionerId?: string;
}

export interface PractitionerSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  specialty?: string | null;
  officeStart?: string | null;
  officeEnd?: string | null;
  officeWeekdays?: string | null;
  averageRating?: number | null;
  reviewCount: number;
}

export interface DoctorReview {
  id: string;
  practitionerId: string;
  authorName: string;
  isMine: boolean;
  rating: number;
  note: string;
  createdAt: string;
}

export interface PractitionerDetail extends PractitionerSummary {
  reviews: DoctorReview[];
  mine?: DoctorReview | null;
}

/** @deprecated Use CreateAppointmentDto */
export type CreateAppointmentRequest = CreateAppointmentDto;

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  specialty?: string | null;
  createdAt: string;
  officeStart?: string | null;
  officeEnd?: string | null;
  officeWeekdays?: string | null;
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  dateOfBirth?: string | null;
  bloodType?: string | null;
  sex?: string | null;
  gender?: string | null;
  genderDetail?: string | null;
  medications?: string[] | null;
  problemCode?: string | null;
  problemLabel?: string | null;
  problemDetail?: string | null;
  allergies?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  assignedPractitionerId?: string | null;
  assignedPractitionerName?: string | null;
  medicalNotes?: string | null;
  createdAt: string;
}

export interface PatientFile {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface CreatePatientDto {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  bloodType?: string;
  sex?: string;
  gender?: string;
  genderDetail?: string;
  medications?: string[];
  problemCode?: string;
  problemDetail?: string;
  allergies?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  assignedPractitionerId?: string;
  medicalNotes?: string;
}

export interface UpdatePatientDto {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  bloodType?: string;
  sex?: string;
  gender?: string;
  genderDetail?: string;
  medications?: string[];
  problemCode?: string;
  problemDetail?: string;
  allergies?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  assignedPractitionerId?: string;
  medicalNotes?: string;
}

export type AuditAction = "CREATE" | "UPDATE" | "DELETE" | string;

export interface AuditLog {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  action: AuditAction;
  entityName: string;
  entityId: string;
  changes?: string | null;
  timestamp: string;
  ipAddress?: string | null;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface AuthResponse {
  token: string;
  email: string;
  role: string;
  fullName: string;
  clinicId: string;
  clinicName: string;
  clinicTimeZone: string;
  refreshToken: string;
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
  clinicCode: string;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
}

export interface UpdateProfileDto {
  firstName: string;
  lastName: string;
  email: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export type NotificationType = "Appointment" | "Profile" | "Audit" | "System" | string;

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
  link?: string | null;
}

export interface NotificationPreferences {
  emailAppointments: boolean;
  emailAuditAlerts: boolean;
}

export interface GeneralSettings {
  theme: "system" | "light" | "dark";
  language: "en" | "fr";
}

export interface SecuritySettings {
  sessionTimeoutMinutes: number;
  acknowledgeAuditRetention: boolean;
}

export interface UserSettings {
  theme: GeneralSettings["theme"];
  language: GeneralSettings["language"];
  emailAppointments: boolean;
  emailAuditAlerts: boolean;
  sessionTimeoutMinutes: number;
  acknowledgeAuditRetention: boolean;
}

export interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  kind: string;
  href: string;
}

export interface SearchResults {
  patients: SearchHit[];
  appointments: SearchHit[];
  auditLogs: SearchHit[];
}
