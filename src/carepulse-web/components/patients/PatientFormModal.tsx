"use client";

import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import type { CreatePatientDto, Patient } from "@/lib/types";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export type PatientFormValues = CreatePatientDto;

const emptyForm = (): PatientFormValues => ({
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  dateOfBirth: "",
  bloodType: "",
  medicalNotes: "",
});

function toFormValues(patient?: Patient | null): PatientFormValues {
  if (!patient) return emptyForm();
  return {
    firstName: patient.firstName,
    lastName: patient.lastName,
    email: patient.email,
    phoneNumber: patient.phoneNumber ?? "",
    dateOfBirth: patient.dateOfBirth ?? "",
    bloodType: patient.bloodType ?? "",
    medicalNotes: patient.medicalNotes ?? "",
  };
}

interface PatientFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  patient?: Patient | null;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (values: PatientFormValues) => Promise<void>;
}

export function PatientFormModal({
  open,
  mode,
  patient,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: PatientFormModalProps) {
  const formKey = `${open}:${mode}:${patient?.id ?? "new"}`;
  const [formSource, setFormSource] = useState(formKey);
  const [form, setForm] = useState<PatientFormValues>(() =>
    toFormValues(open && mode === "edit" ? patient : null),
  );
  if (formSource !== formKey) {
    setFormSource(formKey);
    if (open) {
      setForm(toFormValues(mode === "edit" ? patient : null));
    }
  }

  if (!open) return null;

  const title = mode === "edit" ? "Edit Patient" : "Add Patient";
  const subtitle =
    mode === "edit"
      ? "Update clinical demographics for this record."
      : "Create a new clinical patient record.";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phoneNumber: form.phoneNumber?.trim() || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      bloodType: form.bloodType || undefined,
      medicalNotes: form.medicalNotes?.trim() || undefined,
    });
  };

  const close = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog backdrop"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={close}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-form-title"
        className="relative z-10 mx-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--line)] bg-white shadow-xl"
      >
        <div className="sticky top-0 flex items-start justify-between border-b border-[var(--line)] bg-white px-4 py-4 sm:px-5">
          <div className="min-w-0 pr-2">
            <h2
              id="patient-form-title"
              className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-4 py-4 sm:px-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">First name</span>
              <input
                required
                maxLength={100}
                value={form.firstName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, firstName: e.target.value }))
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Last name</span>
              <input
                required
                maxLength={100}
                value={form.lastName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, lastName: e.target.value }))
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Email</span>
            <input
              required
              type="email"
              maxLength={256}
              value={form.email}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Phone</span>
              <input
                type="tel"
                maxLength={32}
                value={form.phoneNumber ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phoneNumber: e.target.value }))
                }
                placeholder="+1 555 0100"
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Date of birth</span>
              <input
                type="date"
                value={form.dateOfBirth ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Blood type</span>
            <select
              value={form.bloodType ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, bloodType: e.target.value }))
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
            >
              <option value="">Not specified</option>
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Medical notes</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={form.medicalNotes ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, medicalNotes: e.target.value }))
              }
              placeholder="Optional clinical notes"
              className="w-full resize-none rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>

          {error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--line)] pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={close}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[var(--ink-muted)] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : mode === "edit" ? (
                "Save changes"
              ) : (
                "Create patient"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
