"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { getUsers } from "@/lib/api";
import { COMMON_MEDICATIONS, GENDER_OPTIONS, INTAKE_PROBLEMS, SEX_OPTIONS } from "@/lib/problems";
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
  sex: "",
  gender: "",
  genderDetail: "",
  medications: [],
  problemCode: "",
  problemDetail: "",
  allergies: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  assignedPractitionerId: "",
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
    sex: patient.sex ?? "",
    gender: patient.gender ?? "",
    genderDetail: patient.genderDetail ?? "",
    medications: patient.medications ?? [],
    problemCode: patient.problemCode ?? "",
    problemDetail: patient.problemDetail ?? "",
    allergies: patient.allergies ?? "",
    emergencyContactName: patient.emergencyContactName ?? "",
    emergencyContactPhone: patient.emergencyContactPhone ?? "",
    assignedPractitionerId: patient.assignedPractitionerId ?? "",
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
  onSubmit: (values: PatientFormValues, files: File[]) => Promise<void>;
}

const fieldClass =
  "min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2";

function MedicationAdder({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="flex gap-2">
      <input
        value={name}
        maxLength={80}
        onChange={(event) => setName(event.target.value)}
        placeholder="Specific medication"
        className={fieldClass}
      />
      <button
        type="button"
        onClick={() => {
          const trimmed = name.trim();
          if (!trimmed) return;
          onAdd(trimmed);
          setName("");
        }}
        className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] px-3 text-sm font-medium text-[var(--ink)]"
      >
        Add
      </button>
    </div>
  );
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
  const [files, setFiles] = useState<File[]>([]);
  if (formSource !== formKey) {
    setFormSource(formKey);
    setFiles([]);
    if (open) {
      setForm(toFormValues(mode === "edit" ? patient : null));
    }
  }

  const staff = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    enabled: open,
  });
  const doctors = (staff.data ?? []).filter(
    (person) => person.role === "Practitioner" || person.role === "Admin",
  );

  if (!open) return null;

  const title = mode === "edit" ? "Update chart" : "New patient intake";
  const detailRequired = form.problemCode === "other";
  const genderSpecific = form.gender === "Specific";
  const selectedMeds = form.medications ?? [];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (detailRequired && !form.problemDetail?.trim()) {
      return;
    }
    if (genderSpecific && !form.genderDetail?.trim()) {
      return;
    }
    await onSubmit(
      {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber?.trim() || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
        bloodType: form.bloodType || undefined,
        sex: form.sex || undefined,
        gender: form.gender || undefined,
        genderDetail: form.gender === "Specific" ? form.genderDetail?.trim() || undefined : undefined,
        medications: selectedMeds,
        problemCode: form.problemCode || undefined,
        problemDetail: form.problemDetail?.trim() || undefined,
        allergies: form.allergies?.trim() || undefined,
        emergencyContactName: form.emergencyContactName?.trim() || undefined,
        emergencyContactPhone: form.emergencyContactPhone?.trim() || undefined,
        assignedPractitionerId: form.assignedPractitionerId || undefined,
        medicalNotes: form.medicalNotes?.trim() || undefined,
      },
      mode === "create" ? files : [],
    );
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
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[var(--line)] bg-white px-4 py-4 sm:px-5">
          <div className="min-w-0 pr-2">
            <h2
              id="patient-form-title"
              className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Name, contact, problem, and the doctor who owns this chart.
            </p>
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
                onChange={(e) => setForm((prev) => ({ ...prev, firstName: e.target.value }))}
                className={fieldClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Last name</span>
              <input
                required
                maxLength={100}
                value={form.lastName}
                onChange={(e) => setForm((prev) => ({ ...prev, lastName: e.target.value }))}
                className={fieldClass}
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
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              className={fieldClass}
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Phone</span>
              <input
                type="tel"
                maxLength={32}
                value={form.phoneNumber ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                placeholder="+1 555 0100"
                className={fieldClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Date of birth</span>
              <input
                type="date"
                value={form.dateOfBirth ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
                className={fieldClass}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Sex</span>
              <select
                value={form.sex ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, sex: e.target.value }))}
                className={fieldClass}
              >
                <option value="">Not specified</option>
                {SEX_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Gender</span>
              <select
                value={form.gender ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}
                className={fieldClass}
              >
                <option value="">Not specified</option>
                {GENDER_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Blood type</span>
              <select
                value={form.bloodType ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, bloodType: e.target.value }))}
                className={fieldClass}
              >
                <option value="">Not specified</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {genderSpecific ? (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Specific gender</span>
              <input
                required
                maxLength={80}
                value={form.genderDetail ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, genderDetail: e.target.value }))}
                className={fieldClass}
              />
            </label>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[var(--ink)]">Medications</legend>
            <div className="flex flex-wrap gap-2">
              {COMMON_MEDICATIONS.map((name) => {
                const on = selectedMeds.some((item) => item.toLowerCase() === name.toLowerCase());
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setForm((prev) => {
                        const current = prev.medications ?? [];
                        const next = on
                          ? current.filter((item) => item.toLowerCase() !== name.toLowerCase())
                          : [...current, name];
                        return { ...prev, medications: next };
                      })
                    }
                    className={`min-h-[36px] rounded-full px-3 text-xs font-medium ${
                      on
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--line)] bg-white text-[var(--ink)]"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            <MedicationAdder
              onAdd={(name) =>
                setForm((prev) => {
                  const current = prev.medications ?? [];
                  if (current.some((item) => item.toLowerCase() === name.toLowerCase())) return prev;
                  return { ...prev, medications: [...current, name] };
                })
              }
            />
            {selectedMeds.length > 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">On the chart: {selectedMeds.join(", ")}</p>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">Choose from the list or add a specific medication.</p>
            )}
          </fieldset>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Problem</span>
            <select
              value={form.problemCode ?? ""}
              onChange={(e) => setForm((prev) => ({ ...prev, problemCode: e.target.value }))}
              className={fieldClass}
            >
              <option value="">Not specified</option>
              {["Mental", "Physical", "Other"].map((category) => (
                <optgroup key={category} label={category}>
                  {INTAKE_PROBLEMS.filter((item) => item.category === category).map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">
              {detailRequired ? "Specific problem" : "How it presents"}
            </span>
            <input
              required={detailRequired}
              maxLength={500}
              value={form.problemDetail ?? ""}
              onChange={(e) => setForm((prev) => ({ ...prev, problemDetail: e.target.value }))}
              placeholder={detailRequired ? "Describe the problem" : "Optional detail"}
              className={fieldClass}
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Assigned doctor</span>
            <select
              value={form.assignedPractitionerId ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, assignedPractitionerId: e.target.value }))
              }
              className={fieldClass}
            >
              <option value="">Unassigned</option>
              {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.firstName} {doctor.lastName}
                      {doctor.specialty ? ` · ${doctor.specialty}` : ""}
                    </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Allergies</span>
            <input
              maxLength={500}
              value={form.allergies ?? ""}
              onChange={(e) => setForm((prev) => ({ ...prev, allergies: e.target.value }))}
              placeholder="None known, or list them"
              className={fieldClass}
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Emergency contact</span>
              <input
                maxLength={100}
                value={form.emergencyContactName ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, emergencyContactName: e.target.value }))
                }
                className={fieldClass}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Emergency phone</span>
              <input
                type="tel"
                maxLength={32}
                value={form.emergencyContactPhone ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, emergencyContactPhone: e.target.value }))
                }
                className={fieldClass}
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Intake notes</span>
            <textarea
              rows={3}
              maxLength={4000}
              value={form.medicalNotes ?? ""}
              onChange={(e) => setForm((prev) => ({ ...prev, medicalNotes: e.target.value }))}
              placeholder="Anything else the chart should carry"
              className="w-full resize-none rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>

          {mode === "create" ? (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Medical files</span>
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                className="block w-full text-sm text-[var(--ink)] file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-teal-900"
              />
              <span className="block text-xs text-[var(--ink-muted)]">
                PDF, PNG, JPEG, WebP, or text. 10 MB each.
              </span>
            </label>
          ) : null}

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
                "Save chart"
              ) : (
                "Create chart"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
