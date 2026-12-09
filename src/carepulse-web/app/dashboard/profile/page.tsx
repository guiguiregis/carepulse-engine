"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Loader2, Lock, Shield, UserRound, X } from "lucide-react";
import { PatientHealthForm } from "@/components/patients/PatientHealthForm";
import {
  useChangePassword,
  useMyProfile,
  useUpdateProfile,
} from "@/hooks/useProfile";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage, getMyChart } from "@/lib/api";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error";

function Toast({
  tone,
  message,
  onDismiss,
}: {
  tone: ToastTone;
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className={cn(
        "fixed bottom-4 left-4 right-4 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg sm:left-auto sm:right-6 sm:bottom-6",
        tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-950"
          : "border-rose-200 bg-rose-50 text-rose-950",
      )}
    >
      {tone === "success" ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <p className="min-w-0 flex-1 font-medium">{message}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="rounded-lg p-1 opacity-70 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function ProfilePage() {
  const { updateSessionUser, user } = useAuth();
  const isPatient = user?.role === "Patient";
  const { data: profile, isLoading, isError, error, refetch } = useMyProfile();
  const chart = useQuery({
    queryKey: ["my-chart"],
    queryFn: getMyChart,
    enabled: isPatient,
  });
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(
    null,
  );
  const [loadedProfileId, setLoadedProfileId] = useState<string | null>(null);
  if (profile && profile.id !== loadedProfileId) {
    setLoadedProfileId(profile.id);
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setEmail(profile.email);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const onSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const updated = await updateProfile.mutateAsync({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
      });
      updateSessionUser({
        email: updated.email,
        fullName: `${updated.firstName} ${updated.lastName}`.trim(),
        role: updated.role,
      });
      setToast({ tone: "success", message: "Profile updated successfully." });
    } catch (err) {
      setToast({ tone: "error", message: getApiErrorMessage(err) });
    }
  };

  const onChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setToast({ tone: "error", message: "New passwords do not match." });
      return;
    }
    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setToast({ tone: "success", message: "Password changed successfully." });
    } catch (err) {
      setToast({ tone: "error", message: getApiErrorMessage(err) });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[var(--ink-muted)]">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
        <p className="font-semibold">Unable to load profile</p>
        <p className="mt-1">{getApiErrorMessage(error)}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-rose-900 px-3 text-xs font-semibold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
          {isPatient ? "Your profile" : "User Profile"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {isPatient
            ? "Update your identity and the health details on your chart."
            : "Manage your CarePulse identity, contact details, and password."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        <section className="rounded-2xl border border-[var(--line)] bg-white p-4 md:p-6 md:col-span-1">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <UserRound className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[var(--ink)]">
            {profile.firstName} {profile.lastName}
          </h2>
          <p className="mt-1 break-all text-sm text-[var(--ink-muted)]">
            {profile.email}
          </p>
          <span className="mt-3 inline-flex rounded-md bg-teal-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-teal-800 ring-1 ring-inset ring-teal-200">
            {profile.role}
          </span>
          <p className="mt-4 text-xs text-[var(--ink-muted)]">
            Member since {new Date(profile.createdAt).toLocaleDateString()}
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-white p-4 md:col-span-2 md:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {isPatient ? "Health profile" : "Edit profile"}
            </h2>
          </div>
          {isPatient ? (
            chart.isLoading ? (
              <div className="flex min-h-[12rem] items-center justify-center text-[var(--ink-muted)]">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
              </div>
            ) : chart.isError || !chart.data ? (
              <p className="text-sm text-[var(--danger)]">{getApiErrorMessage(chart.error)}</p>
            ) : (
              <PatientHealthForm
                key={chart.data.id + chart.data.email}
                chart={chart.data}
                onSaved={(updated) => {
                  updateSessionUser({
                    email: updated.email,
                    fullName: `${updated.firstName} ${updated.lastName}`.trim(),
                    role: user?.role || "Patient",
                  });
                  void chart.refetch();
                  void refetch();
                  setToast({ tone: "success", message: "Profile updated successfully." });
                }}
              />
            )
          ) : (
          <form onSubmit={onSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">First name</span>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Last name</span>
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium text-[var(--ink)]">Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {updateProfile.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save profile"
                )}
              </button>
            </div>
          </form>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-white p-4 md:col-span-3 md:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Change password
            </h2>
          </div>
          <form
            onSubmit={onChangePassword}
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Current password</span>
              <input
                required
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">New password</span>
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-[var(--ink)]">Confirm new password</span>
              <input
                required
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={changePassword.isPending}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {changePassword.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating…
                  </>
                ) : (
                  "Update password"
                )}
              </button>
            </div>
          </form>
        </section>
      </div>

      {toast ? (
        <Toast
          tone={toast.tone}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
