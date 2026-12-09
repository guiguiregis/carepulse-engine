"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Star } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage, getPractitioners } from "@/lib/api";

function hoursLabel(start?: string | null, end?: string | null, weekdays?: string | null) {
  if (!start || !end) return "Hours on request";
  const days = weekdays?.replaceAll(",", ", ") || "Monday–Friday";
  return `${days} · ${start}–${end}`;
}

export default function DoctorsPage() {
  const { user } = useAuth();
  const doctors = useQuery({
    queryKey: ["practitioners"],
    queryFn: getPractitioners,
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
          Doctors
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
          {user?.role === "Patient"
            ? "Open a profile to see hours and leave a note about your visit."
            : `Practitioners at ${user?.clinicName || "this clinic"}.`}
        </p>
      </div>

      {doctors.isLoading ? (
        <div className="flex min-h-[30vh] items-center justify-center text-[var(--ink-muted)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        </div>
      ) : doctors.isError ? (
        <p className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]">
          {getApiErrorMessage(doctors.error)}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(doctors.data ?? []).map((doctor) => (
            <Link
              key={doctor.id}
              href={`/dashboard/doctors/${doctor.id}`}
              className="rounded-2xl border border-[var(--line)] bg-white p-4 transition hover:border-[var(--accent)]"
            >
              <p className="font-semibold text-[var(--ink)]">
                {doctor.firstName} {doctor.lastName}
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {doctor.specialty || "General practice"}
              </p>
              <p className="mt-2 text-sm text-[var(--ink)]">
                {hoursLabel(doctor.officeStart, doctor.officeEnd, doctor.officeWeekdays)}
              </p>
              <p className="mt-3 inline-flex items-center gap-1 text-sm text-[var(--ink)]">
                <Star className="h-4 w-4 text-[var(--accent)]" />
                {doctor.reviewCount > 0
                  ? `${doctor.averageRating?.toFixed(1)} · ${doctor.reviewCount} note${doctor.reviewCount === 1 ? "" : "s"}`
                  : "No notes yet"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
