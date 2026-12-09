"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { PatientFormModal, type PatientFormValues } from "@/components/patients/PatientFormModal";
import { useAppointments, useUpdateAppointment } from "@/hooks/useAppointments";
import { patientKeys, useUpdatePatient } from "@/hooks/usePatients";
import {
  deletePatientFile,
  downloadPatientFile,
  getApiErrorMessage,
  getPatientById,
  getPatientFiles,
  uploadPatientFile,
} from "@/lib/api";
import { formatInClinic } from "@/lib/clinic-time";
import type { Appointment } from "@/lib/types";

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useAuth();
  const timeZone = user?.clinicTimeZone || "America/New_York";
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const updatePatient = useUpdatePatient();

  const patient = useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: () => getPatientById(id),
    enabled: Boolean(id),
  });
  const files = useQuery({
    queryKey: ["patient-files", id],
    queryFn: () => getPatientFiles(id),
    enabled: Boolean(id),
  });
  const visits = useAppointments({ patientId: id, page: 1, pageSize: 50 });
  const upload = useMutation({
    mutationFn: (file: File) => uploadPatientFile(id, file),
    onSuccess: async () => {
      setFileError(null);
      await queryClient.invalidateQueries({ queryKey: ["patient-files", id] });
    },
    onError: (error) => setFileError(getApiErrorMessage(error)),
  });
  const removeFile = useMutation({
    mutationFn: (fileId: string) => deletePatientFile(id, fileId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patient-files", id] });
    },
  });

  const record = patient.data;

  const saveChart = async (values: PatientFormValues) => {
    setFormError(null);
    try {
      await updatePatient.mutateAsync({ id, payload: values });
      setEditing(false);
    } catch (error) {
      setFormError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/dashboard/patients" className="text-sm font-medium text-[var(--accent)]">
        Back to patients
      </Link>

      {patient.isLoading ? (
        <p className="text-sm text-[var(--ink-muted)]">Loading chart…</p>
      ) : patient.isError ? (
        <p className="text-sm text-rose-800">{getApiErrorMessage(patient.error)}</p>
      ) : record ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
                {record.firstName} {record.lastName}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {record.problemLabel || "No problem recorded"}
                {record.assignedPractitionerName ? ` · ${record.assignedPractitionerName}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setEditing(true);
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--ink)]"
              >
                Update chart
              </button>
              <Link
                href={`/dashboard/appointments?patientId=${record.id}`}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white"
              >
                Book a visit
              </Link>
            </div>
          </div>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
              <h2 className="text-base font-semibold text-[var(--ink)]">Chart</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Fact label="Phone" value={record.phoneNumber} />
                <Fact label="Email" value={record.email} />
                <Fact label="Date of birth" value={record.dateOfBirth} />
                <Fact label="Sex" value={record.sex} />
                <Fact
                  label="Gender"
                  value={record.gender === "Specific" ? record.genderDetail : record.gender}
                />
                <Fact label="Blood type" value={record.bloodType} />
                <Fact label="Allergies" value={record.allergies} />
                <Fact
                  label="Emergency"
                  value={
                    [record.emergencyContactName, record.emergencyContactPhone]
                      .filter(Boolean)
                      .join(" · ") || null
                  }
                />
              </dl>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
              <h2 className="text-base font-semibold text-[var(--ink)]">Problem</h2>
              <p className="mt-3 text-sm font-medium text-[var(--ink)]">
                {record.problemLabel || "Not recorded"}
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {record.problemDetail || "No extra detail."}
              </p>
              <h3 className="mt-4 text-sm font-semibold text-[var(--ink)]">Medications</h3>
              {(record.medications?.length ?? 0) === 0 ? (
                <p className="mt-1 text-sm text-[var(--ink-muted)]">None recorded.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {record.medications?.map((name) => (
                    <li
                      key={name}
                      className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900"
                    >
                      {name}
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="mt-4 text-sm font-semibold text-[var(--ink)]">Intake notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ink-muted)]">
                {record.medicalNotes || "None."}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--ink)]">Files</h2>
              <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-[var(--line)] px-3 text-sm font-medium text-[var(--ink)]">
                {upload.isPending ? "Uploading…" : "Upload"}
                <input
                  type="file"
                  className="sr-only"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain"
                  disabled={upload.isPending}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) upload.mutate(file);
                  }}
                />
              </label>
            </div>
            {fileError ? <p className="mt-2 text-sm text-rose-800">{fileError}</p> : null}
            {(files.data?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[var(--ink-muted)]">No files on this chart.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--line)]">
                {files.data?.map((file) => (
                  <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink)]">{file.fileName}</p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {formatBytes(file.sizeBytes)} · {formatInClinic(file.uploadedAt, timeZone)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void downloadPatientFile(id, file.id, file.fileName)}
                        className="min-h-[40px] rounded-lg px-3 text-sm font-medium text-[var(--accent)]"
                      >
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFile.mutate(file.id)}
                        className="min-h-[40px] rounded-lg px-3 text-sm font-medium text-rose-700"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-white p-4 sm:p-5">
            <h2 className="text-base font-semibold text-[var(--ink)]">Consultations</h2>
            {visits.isLoading ? (
              <p className="mt-3 text-sm text-[var(--ink-muted)]">Loading visits…</p>
            ) : (visits.data?.items.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[var(--ink-muted)]">No visits on file.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {visits.data?.items.map((visit) => (
                  <VisitNote key={`${visit.id}:${visit.notes ?? ""}`} visit={visit} timeZone={timeZone} />
                ))}
              </ul>
            )}
          </section>

          <PatientFormModal
            open={editing}
            mode="edit"
            patient={record}
            isSubmitting={updatePatient.isPending}
            error={formError}
            onClose={() => setEditing(false)}
            onSubmit={saveChart}
          />
        </>
      ) : null}
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-[var(--ink-muted)]">{label}</dt>
      <dd className="text-right text-[var(--ink)]">{value || "—"}</dd>
    </div>
  );
}

function VisitNote({ visit, timeZone }: { visit: Appointment; timeZone: string }) {
  const update = useUpdateAppointment();
  const [notes, setNotes] = useState(visit.notes ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setSaved(false);
    try {
      await update.mutateAsync({ id: visit.id, payload: { notes } });
      setSaved(true);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <li className="rounded-xl border border-[var(--line)] p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-medium text-[var(--ink)]">{visit.reason || visit.status}</p>
          <p className="text-sm text-[var(--ink-muted)]">
            {visit.practitionerName} · {visit.status}
          </p>
        </div>
        <p className="text-sm text-[var(--ink)]">
          {formatInClinic(visit.appointmentDate || visit.scheduledAt, timeZone)}
        </p>
      </div>
      <label className="mt-3 block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Note</span>
        <textarea
          rows={3}
          maxLength={4000}
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value);
            setSaved(false);
          }}
          className="w-full resize-none rounded-xl border border-[var(--line)] px-3 py-2 outline-none ring-[var(--accent)] focus:ring-2"
        />
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={update.isPending}
          className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--accent)] px-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {update.isPending ? "Saving…" : "Save note"}
        </button>
        {saved ? <span className="text-sm text-emerald-800">Saved</span> : null}
        {error ? <span className="text-sm text-rose-800">{error}</span> : null}
      </div>
    </li>
  );
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
