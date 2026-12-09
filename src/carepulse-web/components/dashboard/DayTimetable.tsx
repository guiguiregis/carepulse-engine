"use client";

import { clinicLocalInputToUtc } from "@/lib/clinic-time";
import type { Appointment, UserSummary } from "@/lib/types";

const blocking = new Set(["Pending", "Scheduled", "Confirmed", "InProgress"]);

export function DayTimetable({
  day,
  timeZone,
  doctors,
  visits,
  onPrevious,
  onNext,
  onToday,
}: {
  day: string;
  timeZone: string;
  doctors: UserSummary[];
  visits: Appointment[];
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  const slots = buildSlots();
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(
    new Date(clinicLocalInputToUtc(`${day}T12:00`, timeZone)),
  );

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--ink)]">Timetable</h2>
          <p className="text-sm text-[var(--ink-muted)]">
            {weekday}, {day} · 08:00–19:00
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onPrevious} className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-sm">
            Previous
          </button>
          <button type="button" onClick={onToday} className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-sm">
            Today
          </button>
          <button type="button" onClick={onNext} className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-sm">
            Next
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--ink-muted)]">
        <Legend className="bg-emerald-100" label="Free" />
        <Legend className="bg-rose-200" label="Booked" />
        <Legend className="bg-slate-200" label="Outside hours" />
      </div>

      {doctors.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--ink-muted)]">No doctors are on the roster.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-1 text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white px-2 py-1 text-xs font-medium text-[var(--ink-muted)]">
                  Doctor
                </th>
                {slots.map((slot) => (
                  <th key={slot} className="px-1 py-1 text-center text-[10px] font-medium text-[var(--ink-muted)]">
                    {slot.endsWith(":00") ? slot.slice(0, 2) : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {doctors.map((doctor) => (
                <tr key={doctor.id}>
                  <th className="sticky left-0 z-10 bg-white px-2 py-1 text-left text-xs font-medium text-[var(--ink)]">
                    <span className="block whitespace-nowrap">{doctor.firstName} {doctor.lastName}</span>
                    <span className="block font-normal text-[var(--ink-muted)]">{doctor.specialty}</span>
                  </th>
                  {slots.map((slot) => {
                    const cell = slotState(doctor, day, slot, weekday, timeZone, visits);
                    return (
                      <td
                        key={slot}
                        title={cell.title}
                        className={`h-8 min-w-8 rounded-md ${cell.className}`}
                      />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded-sm ${className}`} />
      {label}
    </span>
  );
}

function buildSlots() {
  const slots: string[] = [];
  for (let hour = 8; hour < 19; hour += 1) {
    slots.push(`${hour.toString().padStart(2, "0")}:00`);
    slots.push(`${hour.toString().padStart(2, "0")}:30`);
  }
  return slots;
}

function slotState(
  doctor: UserSummary,
  day: string,
  slot: string,
  weekday: string,
  timeZone: string,
  visits: Appointment[],
) {
  const slotStart = new Date(clinicLocalInputToUtc(`${day}T${slot}`, timeZone)).getTime();
  const slotEnd = slotStart + 30 * 60_000;
  const open = isOpen(doctor, weekday, slot);
  if (!open) {
    return { className: "bg-slate-200", title: `${slot} outside hours` };
  }

  const visit = visits.find((item) => {
    if (item.practitionerId !== doctor.id || !blocking.has(item.status)) return false;
    const start = new Date(item.appointmentDate || item.scheduledAt).getTime();
    const end = start + (item.durationMinutes || 30) * 60_000;
    return start < slotEnd && end > slotStart;
  });
  if (visit) {
    return {
      className: "bg-rose-200",
      title: `${slot} ${visit.patientName || "Booked"} · ${visit.reason || visit.status}`,
    };
  }
  return { className: "bg-emerald-100", title: `${slot} free` };
}

function isOpen(doctor: UserSummary, weekday: string, slot: string) {
  if (!doctor.officeStart || !doctor.officeEnd || !doctor.officeWeekdays) return false;
  const days = doctor.officeWeekdays.split(",").map((day) => day.trim().toLowerCase());
  if (!days.includes(weekday.toLowerCase())) return false;
  const end = addMinutes(slot, 30);
  return slot >= doctor.officeStart && end <= doctor.officeEnd;
}

function addMinutes(slot: string, minutes: number) {
  const [hour, minute] = slot.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  return `${Math.floor(total / 60).toString().padStart(2, "0")}:${(total % 60).toString().padStart(2, "0")}`;
}
