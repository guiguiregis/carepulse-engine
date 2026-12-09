"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PatientFormModal, type PatientFormValues } from "@/components/patients/PatientFormModal";
import { ListPager } from "@/components/ListPager";
import {
  useCreatePatient,
  useDeletePatient,
  usePatients,
  useUpdatePatient,
} from "@/hooks/usePatients";
import { getApiErrorMessage, uploadPatientFile } from "@/lib/api";
import type { Patient } from "@/lib/types";
import { cn, formatDateOfBirth } from "@/lib/utils";

type ToastTone = "success" | "error";

interface ToastState {
  tone: ToastTone;
  message: string;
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

function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastState;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className={cn(
        "fixed bottom-4 left-4 right-4 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg sm:left-auto sm:right-6 sm:bottom-6",
        toast.tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : "border-rose-200 bg-rose-50 text-rose-950",
      )}
    >
      <p className="min-w-0 flex-1 font-medium">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="rounded-lg p-1 opacity-70 hover:bg-white/60 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function PatientsRoute() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <PatientsPage />
    </Suspense>
  );
}

function PatientsPage() {
  const params = useSearchParams();
  const queryFromUrl = params.get("q") ?? "";
  const [searchInput, setSearchInput] = useState(queryFromUrl);
  const [debouncedSearch, setDebouncedSearch] = useState(queryFromUrl);
  const [appliedQuery, setAppliedQuery] = useState(queryFromUrl);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [page, setPage] = useState(1);
  const [pageSearch, setPageSearch] = useState(queryFromUrl);
  if (queryFromUrl !== appliedQuery) {
    setAppliedQuery(queryFromUrl);
    setSearchInput(queryFromUrl);
    setDebouncedSearch(queryFromUrl);
  }
  if (debouncedSearch !== pageSearch) {
    setPageSearch(debouncedSearch);
    setPage(1);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const {
    data: patientPage,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = usePatients(debouncedSearch, page);
  const patients = patientPage?.items ?? [];

  const createMutation = useCreatePatient();
  const updateMutation = useUpdatePatient();
  const deleteMutation = useDeletePatient();

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const showToast = (tone: ToastTone, message: string) => {
    setToast({ tone, message });
  };

  const openCreate = () => {
    setModalMode("create");
    setSelectedPatient(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (patient: Patient) => {
    setModalMode("edit");
    setSelectedPatient(patient);
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setModalOpen(false);
    setFormError(null);
    setSelectedPatient(null);
  };

  const handleSubmit = async (values: PatientFormValues, files: File[]) => {
    setFormError(null);
    try {
      if (modalMode === "edit" && selectedPatient) {
        await updateMutation.mutateAsync({
          id: selectedPatient.id,
          payload: values,
        });
        showToast("success", "Chart updated.");
      } else {
        const created = await createMutation.mutateAsync(values);
        if (files.length > 0) {
          await Promise.all(files.map((file) => uploadPatientFile(created.id, file)));
        }
        showToast("success", "Chart created.");
      }
      setModalOpen(false);
      setSelectedPatient(null);
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast(
        "success",
        `${deleteTarget.firstName} ${deleteTarget.lastName} was deleted.`,
      );
      setDeleteTarget(null);
    } catch (err) {
      showToast("error", getApiErrorMessage(err));
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
            Patients
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
            Clinical directory for CarePulse. Search, create, and maintain patient
            records used by the appointments module.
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
            Add Patient
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, or phone…"
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] outline-none ring-[var(--accent)] placeholder:text-slate-400 focus:ring-2"
          />
        </label>
        {debouncedSearch ? (
          <p className="text-xs text-[var(--ink-muted)] sm:shrink-0">
            Filtering by “{debouncedSearch}”
          </p>
        ) : null}
      </div>

      {isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to load patients</p>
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
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {patients.length === 0 ? (
              <div className="rounded-2xl border border-[var(--line)] bg-white px-4 py-12 text-center text-[var(--ink-muted)]">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[var(--accent)] ring-1 ring-teal-100">
                  <Users className="h-5 w-5" />
                </div>
                <p>
                  {debouncedSearch
                    ? `No patients match “${debouncedSearch}”.`
                    : "No patients yet. Click Add Patient to create one."}
                </p>
              </div>
            ) : (
              patients.map((patient) => (
                <article
                  key={patient.id}
                  className="rounded-2xl border border-[var(--line)] bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-[var(--ink)]">
                        <Link
                          href={`/dashboard/patients/${patient.id}`}
                          className="hover:text-[var(--accent)] hover:underline"
                        >
                          {patient.firstName} {patient.lastName}
                        </Link>
                      </h2>
                      <p className="mt-0.5 truncate text-sm text-[var(--ink-muted)]">
                        {patient.problemLabel || "No problem recorded"} · {patient.email}
                      </p>
                    </div>
                    {patient.bloodType ? (
                      <span className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-900 ring-1 ring-inset ring-teal-200">
                        {patient.bloodType}
                      </span>
                    ) : null}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                        Phone
                      </dt>
                      <dd className="text-[var(--ink)]">
                        {patient.phoneNumber || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                        Date of birth
                      </dt>
                      <dd className="text-[var(--ink)]">
                        {formatDateOfBirth(patient.dateOfBirth)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(patient)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--ink)]"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(patient)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 text-sm font-medium text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[var(--line)] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[var(--table-head)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-4 py-3">Full Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Date of Birth</th>
                    <th className="px-4 py-3">Blood Type</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {patients.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-16 text-center text-[var(--ink-muted)]">
                        {debouncedSearch
                          ? `No patients match “${debouncedSearch}”.`
                          : "No patients yet. Click Add Patient to create one."}
                      </td>
                    </tr>
                  ) : (
                    patients.map((patient) => (
                      <tr key={patient.id} className="transition hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 font-medium text-[var(--ink)]">
                          <Link
                            href={`/dashboard/patients/${patient.id}`}
                            className="hover:text-[var(--accent)] hover:underline"
                          >
                            {patient.firstName} {patient.lastName}
                          </Link>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {patient.problemLabel || "No problem recorded"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                          {patient.email}
                        </td>
                        <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                          {patient.phoneNumber || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-[var(--ink)]">
                          {formatDateOfBirth(patient.dateOfBirth)}
                        </td>
                        <td className="px-4 py-3.5">
                          {patient.bloodType ? (
                            <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-900 ring-1 ring-inset ring-teal-200">
                              {patient.bloodType}
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${patient.firstName} ${patient.lastName}`}
                              onClick={() => openEdit(patient)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-slate-100 hover:text-[var(--ink)]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${patient.firstName} ${patient.lastName}`}
                              onClick={() => setDeleteTarget(patient)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-[var(--line)] px-4 py-3">
              <ListPager
                page={patientPage?.page ?? 1}
                totalPages={patientPage?.totalPages ?? 0}
                totalCount={patientPage?.totalCount ?? patients.length}
                onPage={setPage}
              />
            </div>
          </div>
        </>
      ) : null}

      <PatientFormModal
        open={modalOpen}
        mode={modalMode}
        patient={selectedPatient}
        isSubmitting={isSaving}
        error={formError}
        onClose={closeModal}
        onSubmit={handleSubmit}
      />

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <button
            type="button"
            aria-label="Close dialog backdrop"
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => {
              if (!deleteMutation.isPending) setDeleteTarget(null);
            }}
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-patient-title"
            className="relative z-10 mx-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-5 shadow-xl"
          >
            <h2
              id="delete-patient-title"
              className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]"
            >
              Delete patient?
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              This will permanently remove{" "}
              <span className="font-semibold text-[var(--ink)]">
                {deleteTarget.firstName} {deleteTarget.lastName}
              </span>
              . Patients with existing appointments cannot be deleted.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteTarget(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[var(--ink-muted)] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => void confirmDelete()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      ) : null}
    </div>
  );
}
