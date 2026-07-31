"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import {
  useAppointments,
  useCreateAppointment,
  useUsers,
} from "@/hooks/useAppointments";
import { getApiErrorMessage } from "@/lib/api";
import type { AppointmentStatus } from "@/lib/types";
import { cn, formatAppointmentDate } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  Scheduled: "bg-amber-50 text-amber-900 ring-amber-200",
  Confirmed: "bg-sky-50 text-sky-900 ring-sky-200",
  InProgress: "bg-teal-50 text-teal-900 ring-teal-200",
  Completed: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  Cancelled: "bg-rose-50 text-rose-900 ring-rose-200",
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

function MetricSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="h-[76px] animate-pulse rounded-2xl border border-[var(--line)] bg-white"
        />
      ))}
    </div>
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

interface CreateFormState {
  patientId: string;
  practitionerId: string;
  scheduledAt: string;
  durationMinutes: number;
  notes: string;
}

const emptyForm = (): CreateFormState => ({
  patientId: "",
  practitionerId: "",
  scheduledAt: "",
  durationMinutes: 30,
  notes: "",
});

export default function AppointmentsPage() {
  const {
    data: appointments = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAppointments();

  const createMutation = useCreateAppointment();
  const usersQuery = useUsers();

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState<CreateFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const patients = useMemo(
    () => (usersQuery.data ?? []).filter((u) => u.role === "Patient"),
    [usersQuery.data],
  );
  const practitioners = useMemo(
    () =>
      (usersQuery.data ?? []).filter(
        (u) => u.role === "Practitioner" || u.role === "Admin",
      ),
    [usersQuery.data],
  );

  const metrics = useMemo(() => {
    const scheduled = appointments.filter(
      (a) => a.status === "Scheduled" || a.status === "Confirmed",
    ).length;
    const completed = appointments.filter((a) => a.status === "Completed").length;
    const cancelled = appointments.filter((a) => a.status === "Cancelled").length;
    return { scheduled, completed, cancelled, total: appointments.length };
  }, [appointments]);

  const metricCards = [
    {
      label: "Total Scheduled",
      value: metrics.scheduled,
      icon: CalendarClock,
      tone: "text-amber-700 bg-amber-50 ring-amber-200",
    },
    {
      label: "Completed",
      value: metrics.completed,
      icon: CalendarCheck2,
      tone: "text-emerald-700 bg-emerald-50 ring-emerald-200",
    },
    {
      label: "Cancelled",
      value: metrics.cancelled,
      icon: CalendarX2,
      tone: "text-rose-700 bg-rose-50 ring-rose-200",
    },
  ];

  const openModal = () => {
    setForm(emptyForm());
    setFormError(null);
    setIsModalOpen(true);
    void usersQuery.refetch();
  };

  const closeModal = () => {
    if (createMutation.isPending) return;
    setIsModalOpen(false);
    setFormError(null);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!form.patientId || !form.practitionerId || !form.scheduledAt) {
      setFormError("Patient, practitioner, and schedule time are required.");
      return;
    }

    // datetime-local is local wall time — send as UTC ISO for the API.
    const scheduledAt = new Date(form.scheduledAt).toISOString();

    try {
      await createMutation.mutateAsync({
        patientId: form.patientId,
        practitionerId: form.practitionerId,
        scheduledAt,
        durationMinutes: Number(form.durationMinutes) || 30,
        notes: form.notes.trim() || undefined,
      });
      setIsModalOpen(false);
      setForm(emptyForm());
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-[var(--ink)]">
            Appointments
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
            Live schedule board powered by CarePulse Engine. Overlaps are rejected
            server-side before save.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)] transition hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Add Appointment
          </button>
        </div>
      </div>

      {isLoading ? <MetricSkeleton /> : (
        <div className="grid gap-3 sm:grid-cols-3">
          {metricCards.map(({ label, value, icon: Icon, tone }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 py-4"
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset",
                  tone,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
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
      )}

      {isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to load appointments</p>
            <p className="mt-1 text-rose-800/90">{getApiErrorMessage(error)}</p>
            <p className="mt-2 text-xs text-rose-800/70">
              Ensure the API is running at{" "}
              <code className="rounded bg-white/70 px-1">http://localhost:5000</code>{" "}
              and CORS allows this origin.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Try again
            </button>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <TableSkeleton />
      ) : !isError ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--table-head)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Practitioner</th>
                  <th className="px-4 py-3">Scheduled Date / Time</th>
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
                      No appointments yet. Click{" "}
                      <span className="font-semibold text-[var(--ink)]">
                        Add Appointment
                      </span>{" "}
                      to create one.
                    </td>
                  </tr>
                ) : (
                  appointments.map((row) => (
                    <tr key={row.id} className="transition hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 font-medium text-[var(--ink)]">
                        {row.patientName ?? "—"}
                      </td>
                      <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                        {row.practitionerName ?? "—"}
                      </td>
                      <td className="px-4 py-3.5 text-[var(--ink)]">
                        {formatAppointmentDate(row.scheduledAt)}
                        <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                          {row.durationMinutes} min
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="relative px-4 py-3.5 text-right">
                        <button
                          type="button"
                          aria-label={`Actions for ${row.patientName ?? row.id}`}
                          onClick={() =>
                            setOpenMenuId((current) =>
                              current === row.id ? null : row.id,
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-slate-100 hover:text-[var(--ink)]"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {openMenuId === row.id ? (
                          <div className="absolute right-4 z-10 mt-1 w-40 overflow-hidden rounded-xl border border-[var(--line)] bg-white py-1 text-left shadow-lg">
                            <button
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm text-[var(--ink)] hover:bg-slate-50"
                              onClick={() => setOpenMenuId(null)}
                            >
                              View details
                            </button>
                            <button
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm text-[var(--ink)] hover:bg-slate-50"
                              onClick={() => setOpenMenuId(null)}
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                              onClick={() => setOpenMenuId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[var(--line)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            Showing {metrics.total} appointment{metrics.total === 1 ? "" : "s"} from
            the CarePulse API
          </div>
        </div>
      ) : null}

      {/* Create appointment modal */}
      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog backdrop"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={closeModal}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-appointment-title"
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--line)] bg-white shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--line)] px-5 py-4">
              <div>
                <h2
                  id="create-appointment-title"
                  className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
                >
                  Add Appointment
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Schedule a conflict-checked clinical encounter.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="space-y-4 px-5 py-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Patient</span>
                <select
                  required
                  value={form.patientId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, patientId: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="">Select patient…</option>
                  {patients.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.firstName} {user.lastName} ({user.email})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Practitioner</span>
                <select
                  required
                  value={form.practitionerId}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      practitionerId: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="">Select practitioner…</option>
                  {practitioners.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.firstName} {user.lastName} ({user.role})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">
                    Scheduled at
                  </span>
                  <input
                    required
                    type="datetime-local"
                    value={form.scheduledAt}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        scheduledAt: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                  />
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">
                    Duration (minutes)
                  </span>
                  <input
                    required
                    type="number"
                    min={5}
                    max={480}
                    value={form.durationMinutes}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        durationMinutes: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Notes</span>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Optional clinical notes"
                  className="w-full resize-none rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>

              {usersQuery.isError ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Could not load users for the selectors. Register Patient /
                  Practitioner accounts via the API first.
                </p>
              ) : null}

              {patients.length === 0 || practitioners.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Need at least one Patient and one Practitioner user. Seeded admin
                  alone is not enough — register roles via{" "}
                  <code>POST /api/auth/register</code>.
                </p>
              ) : null}

              {formError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
                  {formError}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Create appointment
                    </>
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
