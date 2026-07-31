"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import { cn, formatAppointmentDate } from "@/lib/utils";

type AppointmentStatus = "Scheduled" | "Completed" | "Cancelled";

interface MockAppointment {
  id: string;
  patientName: string;
  practitioner: string;
  scheduledAt: string;
  status: AppointmentStatus;
}

const MOCK_APPOINTMENTS: MockAppointment[] = [
  {
    id: "apt-1001",
    patientName: "Amelia Hart",
    practitioner: "Dr. Noah Ellis",
    scheduledAt: "2026-08-01T14:00:00Z",
    status: "Scheduled",
  },
  {
    id: "apt-1002",
    patientName: "Marcus Chen",
    practitioner: "Dr. Noah Ellis",
    scheduledAt: "2026-07-28T09:30:00Z",
    status: "Completed",
  },
  {
    id: "apt-1003",
    patientName: "Sofia Alvarez",
    practitioner: "Dr. Priya Shah",
    scheduledAt: "2026-07-29T16:00:00Z",
    status: "Cancelled",
  },
  {
    id: "apt-1004",
    patientName: "Jordan Blake",
    practitioner: "Dr. Priya Shah",
    scheduledAt: "2026-08-02T11:15:00Z",
    status: "Scheduled",
  },
  {
    id: "apt-1005",
    patientName: "Elena Rossi",
    practitioner: "Dr. Noah Ellis",
    scheduledAt: "2026-07-25T13:00:00Z",
    status: "Completed",
  },
  {
    id: "apt-1006",
    patientName: "Owen Patel",
    practitioner: "Dr. Camille Ng",
    scheduledAt: "2026-08-03T08:45:00Z",
    status: "Scheduled",
  },
  {
    id: "apt-1007",
    patientName: "Harper Quinn",
    practitioner: "Dr. Camille Ng",
    scheduledAt: "2026-07-22T15:30:00Z",
    status: "Cancelled",
  },
];

const statusStyles: Record<AppointmentStatus, string> = {
  Scheduled: "bg-amber-50 text-amber-900 ring-amber-200",
  Completed: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  Cancelled: "bg-rose-50 text-rose-900 ring-rose-200",
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide ring-1 ring-inset",
        statusStyles[status],
      )}
    >
      {status}
    </span>
  );
}

export default function AppointmentsPage() {
  const [appointments] = useState(MOCK_APPOINTMENTS);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const scheduled = appointments.filter((a) => a.status === "Scheduled").length;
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-[var(--ink)]">
            Appointments
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
            Manage clinical encounters across practitioners. Conflict-aware booking
            is enforced by the CarePulse Engine API when connected.
          </p>
        </div>

        <button
          type="button"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Appointment
        </button>
      </div>

      {/* Summary metrics */}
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

      {/* Table */}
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
              {appointments.map((row) => (
                <tr key={row.id} className="transition hover:bg-slate-50/80">
                  <td className="px-4 py-3.5 font-medium text-[var(--ink)]">
                    {row.patientName}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                    {row.practitioner}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--ink)]">
                    {formatAppointmentDate(row.scheduledAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="relative px-4 py-3.5 text-right">
                    <button
                      type="button"
                      aria-label={`Actions for ${row.patientName}`}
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
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[var(--line)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Showing {metrics.total} mock appointments · Connect the API to load live data
        </div>
      </div>
    </div>
  );
}
