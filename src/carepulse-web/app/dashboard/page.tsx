"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Users } from "lucide-react";
import { DayTimetable } from "@/components/dashboard/DayTimetable";
import { useAuth } from "@/context/AuthContext";
import { useAppointments } from "@/hooks/useAppointments";
import { usePatients } from "@/hooks/usePatients";
import { getAppointments, getMyChart, getUsers } from "@/lib/api";
import { clinicLocalInputToUtc, clinicRange, formatInClinic } from "@/lib/clinic-time";
import { buildPatientNotes } from "@/lib/patient-notes";
import type { Appointment, UserSummary } from "@/lib/types";

const blocking = new Set(["Pending", "Scheduled", "Confirmed", "InProgress"]);

export default function DashboardHomePage() {
  const { user } = useAuth();
  const timeZone = user?.clinicTimeZone || "America/New_York";
  const isPatient = user?.role === "Patient";
  const todayStamp = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [boardDay, setBoardDay] = useState(todayStamp);
  const today = clinicRange(timeZone, "today");
  const boardFrom = clinicLocalInputToUtc(`${boardDay}T00:00`, timeZone);
  const boardTo = clinicLocalInputToUtc(`${shiftDay(boardDay, 1)}T00:00`, timeZone);
  const visits = useAppointments({ page: 1, pageSize: 100, from: today.from, to: today.to });
  const board = useAppointments({
    page: 1,
    pageSize: 100,
    from: boardFrom,
    to: boardTo,
  });
  const patients = usePatients(undefined, 1, 1, !isPatient);
  const clinicNotes = useQuery({
    queryKey: ["appointments", "patient-notes"],
    queryFn: () => getAppointments({ page: 1, pageSize: 100 }),
    enabled: isPatient,
  });
  const chart = useQuery({
    queryKey: ["my-chart"],
    queryFn: getMyChart,
    enabled: isPatient,
  });
  const staff = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    enabled: !isPatient,
  });

  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(new Date());
  const afternoonStart = new Date(clinicLocalInputToUtc(`${day}T13:00`, timeZone)).getTime();
  const afternoonEnd = new Date(clinicLocalInputToUtc(`${day}T17:00`, timeZone)).getTime();
  const todaysVisits = visits.data?.items ?? [];
  const free = (staff.data ?? []).filter(
    (person) =>
      coversAfternoon(person, weekday) &&
      !todaysVisits.some(
        (visit) => visit.practitionerId === person.id && overlapsAfternoon(visit, afternoonStart, afternoonEnd),
      ),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
          {isPatient ? "Your visits" : "Today"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {weekday}, {day} · {timeZone}
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--ink)]">On the schedule</h2>
          <Link href="/dashboard/appointments?when=today" className="text-sm font-medium text-[var(--accent)]">
            Open calendar
          </Link>
        </div>
        {visits.isLoading ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">Loading today…</p>
        ) : todaysVisits.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">Nothing booked today.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)]">
            {todaysVisits.map((visit) => (
              <li key={visit.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <div>
                  <p className="font-medium text-[var(--ink)]">
                    {visit.patientName || "Visit"} · {visit.reason || visit.status}
                  </p>
                  <p className="text-sm text-[var(--ink-muted)]">{visit.practitionerName}</p>
                </div>
                <p className="text-sm text-[var(--ink)]">
                  {formatInClinic(visit.appointmentDate || visit.scheduledAt, timeZone)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isPatient ? (
        <section className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">Notes for you</h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Left by a doctor or admin, on a visit or on your chart.
          </p>
          {chart.isLoading || clinicNotes.isLoading ? (
            <p className="mt-4 text-sm text-[var(--ink-muted)]">Loading notes…</p>
          ) : (
            <PatientNotes
              timeZone={timeZone}
              profileNote={chart.data?.medicalNotes}
              profileAuthor={chart.data?.assignedPractitionerName}
              visits={clinicNotes.data?.items ?? []}
            />
          )}
        </section>
      ) : null}

      {isPatient ? (
        <section className="grid gap-3 sm:grid-cols-3">
          <Link href="/dashboard/appointments" className="rounded-2xl border border-[var(--line)] bg-white p-4 text-sm font-semibold text-[var(--ink)]">
            Request or change a visit
          </Link>
          <Link href="/dashboard/doctors" className="rounded-2xl border border-[var(--line)] bg-white p-4 text-sm font-semibold text-[var(--ink)]">
            See doctors and leave a note
          </Link>
          <Link href="/dashboard/profile" className="rounded-2xl border border-[var(--line)] bg-white p-4 text-sm font-semibold text-[var(--ink)]">
            Update your health profile
          </Link>
        </section>
      ) : (
        <DayTimetable
          day={boardDay}
          timeZone={timeZone}
          doctors={(staff.data ?? [])
            .filter((person) => person.role === "Practitioner")
            .sort((a, b) => (a.specialty || "").localeCompare(b.specialty || "") || a.lastName.localeCompare(b.lastName))}
          visits={board.data?.items ?? []}
          onPrevious={() => setBoardDay((current) => shiftDay(current, -1))}
          onNext={() => setBoardDay((current) => shiftDay(current, 1))}
          onToday={() => setBoardDay(todayStamp)}
        />
      )}

      {isPatient ? null : (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--ink)]">Free this afternoon</h2>
            </div>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">13:00–17:00, no blocking visit.</p>
            {free.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--ink-muted)]">No one with office hours is open.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {free.map((person) => (
                  <li key={person.id} className="text-sm text-[var(--ink)]">
                    {person.firstName} {person.lastName}
                    <span className="text-[var(--ink-muted)]">
                      {person.specialty ? ` · ${person.specialty}` : ""} · {person.officeStart}–{person.officeEnd}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link
            href="/dashboard/patients"
            className="rounded-2xl border border-[var(--line)] bg-white p-4 transition hover:border-[var(--accent)] sm:p-5"
          >
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--ink)]">Patients</h2>
            </div>
            <p className="mt-3 font-[family-name:var(--font-display)] text-3xl text-[var(--ink)]">
              {patients.data?.totalCount ?? "—"}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">Active records in this clinic.</p>
          </Link>
        </section>
      )}
    </div>
  );
}

function PatientNotes({
  timeZone,
  profileNote,
  profileAuthor,
  visits,
}: {
  timeZone: string;
  profileNote?: string | null;
  profileAuthor?: string | null;
  visits: Appointment[];
}) {
  const notes = buildPatientNotes({
    profileNote,
    profileAuthor,
    visits: visits.map((visit) => ({
      id: visit.id,
      reason: visit.reason,
      practitionerName: visit.practitionerName,
      at: visit.appointmentDate || visit.scheduledAt,
      notes: visit.notes,
    })),
    formatWhen: (iso) => formatInClinic(iso, timeZone),
  });

  if (notes.length === 0) {
    return <p className="mt-4 text-sm text-[var(--ink-muted)]">No notes from your clinic yet.</p>;
  }

  return (
    <ul className="mt-4 space-y-3">
      {notes.map((note) => (
        <li key={note.id} className="rounded-xl border border-[var(--line)] bg-[var(--background)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
              {note.kind}
            </span>
            <p className="text-sm font-semibold text-[var(--ink)]">{note.title}</p>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {note.author}
            {note.when ? ` · ${note.when}` : ""}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--ink)]">{note.body}</p>
        </li>
      ))}
    </ul>
  );
}

function shiftDay(isoDay: string, days: number) {
  const [year, month, day] = isoDay.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function coversAfternoon(person: UserSummary, weekday: string) {
  if (!person.officeStart || !person.officeEnd || !person.officeWeekdays) return false;
  const days = person.officeWeekdays.split(",").map((day) => day.trim().toLowerCase());
  return days.includes(weekday.toLowerCase()) && person.officeStart <= "13:00" && person.officeEnd >= "17:00";
}

function overlapsAfternoon(visit: Appointment, start: number, end: number) {
  if (!blocking.has(visit.status)) return false;
  const visitStart = new Date(visit.appointmentDate || visit.scheduledAt).getTime();
  const visitEnd = visitStart + (visit.durationMinutes || 30) * 60_000;
  return visitStart < end && visitEnd > start;
}
