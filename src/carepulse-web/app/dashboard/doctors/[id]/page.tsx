"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Star } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage, getPractitioner, saveDoctorReview } from "@/lib/api";

export default function DoctorProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const doctor = useQuery({
    queryKey: ["practitioner", id],
    queryFn: () => getPractitioner(id),
    enabled: Boolean(id),
  });
  const mine = doctor.data?.mine;
  const [rating, setRating] = useState(mine?.rating ?? 5);
  const [note, setNote] = useState(mine?.note ?? "");
  const [loadedReview, setLoadedReview] = useState(mine?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (mine && mine.id !== loadedReview) {
    setLoadedReview(mine.id);
    setRating(mine.rating);
    setNote(mine.note);
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await saveDoctorReview(id, { rating, note: note.trim() });
      await queryClient.invalidateQueries({ queryKey: ["practitioner", id] });
      await queryClient.invalidateQueries({ queryKey: ["practitioners"] });
      setSaved(true);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (doctor.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[var(--ink-muted)]">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (doctor.isError || !doctor.data) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--danger)]">{getApiErrorMessage(doctor.error)}</p>
        <Link href="/dashboard/doctors" className="text-sm font-semibold text-[var(--accent)]">
          Back to doctors
        </Link>
      </div>
    );
  }

  const profile = doctor.data;
  const isPatient = user?.role === "Patient";

  return (
    <div className="space-y-4 sm:space-y-6">
      <Link href="/dashboard/doctors" className="text-sm font-medium text-[var(--accent)]">
        All doctors
      </Link>
      <section className="rounded-2xl border border-[var(--line)] bg-white p-5">
        <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
          {profile.firstName} {profile.lastName}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {profile.specialty || "General practice"}
        </p>
        <p className="mt-3 text-sm text-[var(--ink)]">
          {profile.officeStart && profile.officeEnd
            ? `${profile.officeWeekdays?.replaceAll(",", ", ") || "Monday–Friday"} · ${profile.officeStart}–${profile.officeEnd}`
            : "Hours on request"}
        </p>
        <p className="mt-2 text-sm text-[var(--ink)]">{profile.email}</p>
        <p className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--ink)]">
          <Star className="h-4 w-4 text-[var(--accent)]" />
          {profile.reviewCount > 0
            ? `${profile.averageRating?.toFixed(1)} from ${profile.reviewCount} note${profile.reviewCount === 1 ? "" : "s"}`
            : "No notes yet"}
        </p>
      </section>

      {isPatient ? (
        <section className="rounded-2xl border border-[var(--line)] bg-white p-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {mine ? "Update your note" : "Leave a note"}
          </h2>
          <form onSubmit={onSubmit} className="mt-4 space-y-4">
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${value} star${value === 1 ? "" : "s"}`}
                  onClick={() => setRating(value)}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border ${
                    value <= rating
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--line)] text-[var(--ink-muted)]"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Note</span>
              <textarea
                required
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={4}
                className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
            {saved ? <p className="text-sm text-[var(--accent-ink)]">Note saved.</p> : null}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {mine ? "Save note" : "Post note"}
            </button>
          </form>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">Notes</h2>
        {profile.reviews.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">No one has left a note yet.</p>
        ) : (
          profile.reviews.map((review) => (
            <article key={review.id} className="rounded-2xl border border-[var(--line)] bg-white p-4">
              <p className="text-sm font-semibold text-[var(--ink)]">
                {review.authorName}
                {review.isMine ? " · You" : ""}
                <span className="ml-2 font-medium text-[var(--ink-muted)]">{review.rating}/5</span>
              </p>
              <p className="mt-2 text-sm text-[var(--ink)]">{review.note}</p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
