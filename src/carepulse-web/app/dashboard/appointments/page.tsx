"use client";

import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { ListPager } from "@/components/ListPager";
import {
  useAppointments,
  useCancelAppointment,
  useCreateAppointment,
  useUpdateAppointment,
} from "@/hooks/useAppointments";
import { usePatients } from "@/hooks/usePatients";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage, getPractitioners, getUsers } from "@/lib/api";
import { decodeJwt, userIdFromJwt } from "@/lib/auth-storage";
import {
  clinicLocalInputToUtc,
  clinicRange,
  formatInClinic,
  utcToClinicLocalInput,
} from "@/lib/clinic-time";
import type { Appointment, AppointmentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  Scheduled: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  Pending: "bg-amber-50 text-amber-900 ring-amber-200",
  Cancelled: "bg-rose-50 text-rose-900 ring-rose-200",
  Confirmed: "bg-sky-50 text-sky-900 ring-sky-200",
  InProgress: "bg-teal-50 text-teal-900 ring-teal-200",
  Completed: "bg-slate-100 text-slate-700 ring-slate-200",
  NoShow: "bg-stone-100 text-stone-700 ring-stone-200",
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide ring-1 ring-inset",
        statusStyles[status] ?? "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {status}
    </span>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
      <div className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-10 animate-pulse rounded-lg bg-slate-100"
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

function patientFullName(row: Appointment) {
  return (
    row.patientName ||
    [row.patientFirstName, row.patientLastName].filter(Boolean).join(" ") ||
    "—"
  );
}

interface CreateFormState {
  patientId: string;
  practitionerId: string;
  appointmentDate: string;
  reason: string;
  status: AppointmentStatus;
}

const emptyCreateForm = (): CreateFormState => ({
  patientId: "",
  practitionerId: "",
  appointmentDate: "",
  reason: "",
  status: "Scheduled",
});

export default function AppointmentsRoute() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <AppointmentsPage />
    </Suspense>
  );
}

function AppointmentsPage() {
  const params = useSearchParams();
  const { token, user } = useAuth();
  const timeZone = user?.clinicTimeZone || "America/New_York";
  const isPatient = user?.role === "Patient";
  const practitionerId = useMemo(() => {
    if (!token) return null;
    return userIdFromJwt(decodeJwt(token) ?? {}) ?? null;
  }, [token]);

  const [page, setPage] = useState(1);
  const presetWhen = params.get("when");
  const [when, setWhen] = useState<"all" | "today" | "week">(
    presetWhen === "today" || presetWhen === "week" ? presetWhen : "all",
  );
  const [practitionerFilter, setPractitionerFilter] = useState("");
  const filterKey = `${when}|${practitionerFilter}`;
  const [appliedFilter, setAppliedFilter] = useState(filterKey);
  if (filterKey !== appliedFilter) {
    setAppliedFilter(filterKey);
    setPage(1);
  }
  const range = when === "all" ? null : clinicRange(timeZone, when);
  const {
    data: appointmentPage,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAppointments({
    page,
    pageSize: 25,
    from: range?.from,
    to: range?.to,
    practitionerId: practitionerFilter || undefined,
  });
  const appointments = useMemo(
    () => appointmentPage?.items ?? [],
    [appointmentPage],
  );

  const patientsQuery = usePatients(undefined, 1, 100, !isPatient);
  const patients = patientsQuery.data?.items ?? [];
  const staffQuery = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    enabled: !isPatient,
  });
  const doctorsQuery = useQuery({
    queryKey: ["practitioners"],
    queryFn: getPractitioners,
    enabled: isPatient,
  });
  const staff = isPatient
    ? (doctorsQuery.data ?? []).map((person) => ({
        id: person.id,
        firstName: person.firstName,
        lastName: person.lastName,
        specialty: person.specialty,
        role: "Practitioner",
      }))
    : (staffQuery.data ?? []).filter(
        (person) => person.role === "Practitioner" || person.role === "Admin",
      );

  const createMutation = useCreateAppointment();
  const updateMutation = useUpdateAppointment();
  const cancelMutation = useCancelAppointment();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(emptyCreateForm);
  const [createError, setCreateError] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(
    null,
  );
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [reschedulePractitionerId, setReschedulePractitionerId] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const presetPatientId = params.get("patientId") ?? "";
  const [openedPreset, setOpenedPreset] = useState("");
  if (!isPatient && presetPatientId && presetPatientId !== openedPreset) {
    setOpenedPreset(presetPatientId);
    setCreateForm((prev) => ({ ...prev, patientId: presetPatientId }));
    setIsCreateOpen(true);
  }
  if (isPatient && !createForm.practitionerId && staff.length > 0) {
    setCreateForm((prev) => ({ ...prev, practitionerId: staff[0].id }));
  }
  if (!isPatient && !createForm.practitionerId && staff.length > 0) {
    const preferred =
      staff.find((person) => person.id === practitionerId) ??
      staff.find((person) => person.role === "Practitioner") ??
      staff[0];
    setCreateForm((prev) => ({ ...prev, practitionerId: preferred.id }));
  }

  const metrics = useMemo(() => {
    const scheduled = appointments.filter((a) => a.status === "Scheduled").length;
    const pending = appointments.filter((a) => a.status === "Pending").length;
    const cancelled = appointments.filter((a) => a.status === "Cancelled").length;
    return { scheduled, pending, cancelled, total: appointments.length };
  }, [appointments]);

  const openCreate = () => {
    setCreateForm({
      ...emptyCreateForm(),
      practitionerId: createForm.practitionerId,
    });
    setCreateError(null);
    setIsCreateOpen(true);
    void patientsQuery.refetch();
  };

  const closeCreate = () => {
    if (createMutation.isPending) return;
    setIsCreateOpen(false);
    setCreateError(null);
  };

  const onCreateSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError(null);

    if (!createForm.appointmentDate || (!isPatient && !createForm.patientId)) {
      setCreateError(isPatient ? "Date and time are required." : "Patient and date/time are required.");
      return;
    }

    if (!createForm.practitionerId) {
      setCreateError("Choose the practitioner for this visit.");
      return;
    }

    try {
      await createMutation.mutateAsync({
        patientId: isPatient
          ? "00000000-0000-0000-0000-000000000000"
          : createForm.patientId,
        practitionerId: createForm.practitionerId,
        appointmentDate: clinicLocalInputToUtc(createForm.appointmentDate, timeZone),
        reason: createForm.reason.trim() || undefined,
        status: isPatient ? "Pending" : createForm.status,
        durationMinutes: 30,
      });
      setIsCreateOpen(false);
      setCreateForm(emptyCreateForm());
    } catch (err) {
      setCreateError(getApiErrorMessage(err));
    }
  };

  const openReschedule = (appointment: Appointment) => {
    setRescheduleTarget(appointment);
    setRescheduleDate(
      utcToClinicLocalInput(appointment.appointmentDate || appointment.scheduledAt, timeZone),
    );
    setReschedulePractitionerId(appointment.practitionerId);
    setRescheduleReason(appointment.reason ?? "");
    setRescheduleError(null);
  };

  const onRescheduleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rescheduleTarget) return;
    setRescheduleError(null);

    if (!rescheduleDate) {
      setRescheduleError("Choose a new date and time.");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: rescheduleTarget.id,
        payload: isPatient
          ? {
              appointmentDate: clinicLocalInputToUtc(rescheduleDate, timeZone),
              practitionerId: reschedulePractitionerId,
              reason: rescheduleReason.trim(),
            }
          : {
              appointmentDate: clinicLocalInputToUtc(rescheduleDate, timeZone),
              status:
                rescheduleTarget.status === "Cancelled"
                  ? "Scheduled"
                  : rescheduleTarget.status,
            },
      });
      setRescheduleTarget(null);
    } catch (err) {
      setRescheduleError(getApiErrorMessage(err));
    }
  };

  const onCancel = async (id: string) => {
    setActionError(null);
    setActionNotice(null);
    try {
      await cancelMutation.mutateAsync(id);
      setActionNotice("Visit cancelled. That time is open again.");
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
            Appointments
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
            {isPatient
              ? `Request a visit or change one you already have. Times use ${timeZone}.`
              : `Times use ${timeZone}. Demo staff keep office hours Monday–Friday, 08:00–19:00. A visit outside those hours is rejected.`}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)] transition hover:bg-slate-50 sm:flex-none"
          >
            <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:flex-none"
          >
            <Plus className="h-4 w-4" />
            {isPatient ? "Request a visit" : "New Appointment"}
          </button>
        </div>
      </div>

      {!isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              label: "Scheduled",
              value: metrics.scheduled,
              icon: CalendarCheck2,
              tone: "text-emerald-700 bg-emerald-50 ring-emerald-200",
            },
            {
              label: "Pending",
              value: metrics.pending,
              icon: CalendarClock,
              tone: "text-amber-700 bg-amber-50 ring-amber-200",
            },
            {
              label: "Cancelled",
              value: metrics.cancelled,
              icon: CalendarX2,
              tone: "text-rose-700 bg-rose-50 ring-rose-200",
            },
          ].map(({ label, value, icon: Icon, tone }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 py-4"
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
                  tone,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {label}
                </p>
                <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)]">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {actionError}
        </div>
      ) : null}

      {actionNotice ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {actionNotice}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "today", "week"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setWhen(option)}
            className={cn(
              "min-h-[40px] rounded-full px-3 text-sm font-medium",
              when === option
                ? "bg-[var(--accent)] text-white"
                : "border border-[var(--line)] bg-white text-[var(--ink)]",
            )}
          >
            {option === "all" ? "All" : option === "today" ? "Today" : "This week"}
          </button>
        ))}
        {isPatient ? null : (
          <select
            value={practitionerFilter}
            onChange={(event) => setPractitionerFilter(event.target.value)}
            className="min-h-[40px] rounded-full border border-[var(--line)] bg-white px-3 text-sm"
          >
            <option value="">All practitioners</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.firstName} {person.lastName}
              </option>
            ))}
          </select>
        )}
      </div>

      {isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to load appointments</p>
            <p className="mt-1 text-rose-800/90">{getApiErrorMessage(error)}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Try again
            </button>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <TableSkeleton />
      ) : !isError ? (
        <>
          <div className="space-y-3 md:hidden">
            {appointments.length === 0 ? (
              <div className="rounded-2xl border border-[var(--line)] bg-white px-4 py-12 text-center text-sm text-[var(--ink-muted)]">
                {isPatient
                  ? "No visits yet. Request one when you need it."
                  : "No appointments yet. Tap New Appointment to schedule one."}
              </div>
            ) : (
              appointments.map((row) => {
                const name = patientFullName(row);
                const isCancelled = row.status === "Cancelled";
                return (
                  <article
                    key={row.id}
                    className="rounded-2xl border border-[var(--line)] bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-[var(--ink)]">
                          {isPatient ? row.practitionerName || "Doctor" : name}
                        </h2>
                        <p className="mt-1 text-sm text-[var(--ink-muted)]">
                          {formatInClinic(
                            row.appointmentDate || row.scheduledAt,
                            timeZone,
                          )}
                        </p>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="mt-3 text-sm text-[var(--ink)]">
                      <span className="text-[var(--ink-muted)]">Reason: </span>
                      {row.reason?.trim() || "—"}
                    </p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={isCancelled || updateMutation.isPending}
                        onClick={() => openReschedule(row)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[var(--line)] text-sm font-semibold text-[var(--ink)] disabled:opacity-40"
                      >
                        {isPatient ? "Change" : "Reschedule"}
                      </button>
                      <button
                        type="button"
                        disabled={isCancelled || cancelMutation.isPending}
                        onClick={() => void onCancel(row.id)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-rose-200 text-sm font-semibold text-rose-700 disabled:opacity-40"
                      >
                        Cancel
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-[var(--line)] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[var(--table-head)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-4 py-3">{isPatient ? "Doctor" : "Patient Full Name"}</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {appointments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-16 text-center text-[var(--ink-muted)]"
                      >
                        {isPatient
                          ? "No visits yet. Request one when you need it."
                          : "No appointments yet. Click New Appointment to schedule one."}
                      </td>
                    </tr>
                  ) : (
                    appointments.map((row) => {
                      const name = patientFullName(row);
                      const isCancelled = row.status === "Cancelled";

                      return (
                        <tr key={row.id} className="transition hover:bg-slate-50/80">
                          <td className="px-4 py-3.5 font-medium text-[var(--ink)]">
                            {isPatient ? row.practitionerName || "—" : name}
                            {row.patientEmail ? (
                              <span className="mt-0.5 block text-xs font-normal text-[var(--ink-muted)]">
                                {row.patientEmail}
                              </span>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ink)]">
                            {formatInClinic(
                              row.appointmentDate || row.scheduledAt,
                              timeZone,
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                            {row.reason?.trim() || "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={row.status} />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isCancelled || updateMutation.isPending}
                                onClick={() => openReschedule(row)}
                                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-slate-50 disabled:opacity-40"
                              >
                                {isPatient ? "Change" : "Reschedule"}
                              </button>
                              <button
                                type="button"
                                disabled={isCancelled || cancelMutation.isPending}
                                onClick={() => void onCancel(row.id)}
                                className="inline-flex min-h-[44px] items-center rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                              >
                                Cancel
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-[var(--line)] px-4 py-3">
              <ListPager
                page={appointmentPage?.page ?? 1}
                totalPages={appointmentPage?.totalPages ?? 0}
                totalCount={appointmentPage?.totalCount ?? appointments.length}
                onPage={setPage}
              />
            </div>
          </div>
        </>
      ) : null}

      {isCreateOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <button
            type="button"
            aria-label="Close dialog backdrop"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={closeCreate}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-appointment-title"
            className="relative z-10 mx-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--line)] bg-white shadow-xl"
          >
            <div className="sticky top-0 flex items-start justify-between border-b border-[var(--line)] bg-white px-4 py-4 sm:px-5">
              <div className="min-w-0 pr-2">
                <h2
                  id="create-appointment-title"
                  className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
                >
                  {isPatient ? "Request a visit" : "New Appointment"}
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  {isPatient
                    ? "Choose a doctor and a time. The clinic sees this as a pending request."
                    : "Choose a patient from the clinical directory and schedule the visit."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeCreate}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={onCreateSubmit} className="space-y-4 px-4 py-4 sm:px-5">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Practitioner</span>
                <select
                  required
                  value={createForm.practitionerId}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      practitionerId: e.target.value,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="">Select practitioner…</option>
                  {staff.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.firstName} {person.lastName}
                      {"specialty" in person && person.specialty ? ` · ${person.specialty}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {isPatient ? null : (
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Patient</span>
                <select
                  required
                  value={createForm.patientId}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      patientId: e.target.value,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="">Select patient…</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.firstName} {patient.lastName} ({patient.email})
                    </option>
                  ))}
                </select>
              </label>
              )}

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Date / time ({timeZone})</span>
                <input
                  required
                  type="datetime-local"
                  value={createForm.appointmentDate}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      appointmentDate: e.target.value,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Reason</span>
                <input
                  maxLength={500}
                  value={createForm.reason}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, reason: e.target.value }))
                  }
                  placeholder="e.g. Follow-up consult"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>

              {isPatient ? null : (
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Status</span>
                <select
                  value={createForm.status}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      status: e.target.value as AppointmentStatus,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="Pending">Pending</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>
              )}

              {!isPatient && patientsQuery.isError ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Could not load patients. Open the Patients page and try again.
                </p>
              ) : null}

              {!isPatient && patients.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  No patients found. Add a patient in the Patients module first.
                </p>
              ) : null}

              {createError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
                  {createError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 border-t border-[var(--line)] pt-4 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={closeCreate}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[var(--ink-muted)] hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || (!isPatient && patients.length === 0)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scheduling…
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      {isPatient ? "Send request" : "Schedule appointment"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {rescheduleTarget ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <button
            type="button"
            aria-label="Close dialog backdrop"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => {
              if (!updateMutation.isPending) setRescheduleTarget(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reschedule-title"
            className="relative z-10 mx-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-5 shadow-xl"
          >
            <h2
              id="reschedule-title"
              className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
            >
              {isPatient ? "Change visit" : "Reschedule appointment"}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {patientFullName(rescheduleTarget)}
              {rescheduleTarget.reason
                ? ` · ${rescheduleTarget.reason}`
                : ""}
            </p>

            <form onSubmit={onRescheduleSubmit} className="mt-4 space-y-4">
              {isPatient ? (
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">Doctor</span>
                  <select
                    required
                    value={reschedulePractitionerId}
                    onChange={(e) => setReschedulePractitionerId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                  >
                    {staff.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.firstName} {person.lastName}
                        {"specialty" in person && person.specialty ? ` · ${person.specialty}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">New date / time</span>
                <input
                  required
                  type="datetime-local"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>

              {isPatient ? (
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">Reason</span>
                  <input
                    maxLength={500}
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                  />
                </label>
              ) : null}

              {rescheduleError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
                  {rescheduleError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={updateMutation.isPending}
                  onClick={() => setRescheduleTarget(null)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[var(--ink-muted)] hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : isPatient ? (
                    "Save changes"
                  ) : (
                    "Save new time"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
