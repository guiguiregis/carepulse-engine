"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage } from "@/lib/api";
import type { RegisterRole } from "@/lib/types";

const ROLES: { value: RegisterRole; label: string; hint: string }[] = [
  {
    value: "Practitioner",
    label: "Practitioner",
    hint: "Schedule and manage clinical encounters",
  },
  {
    value: "Patient",
    label: "Patient",
    hint: "View your care appointments and profile",
  },
  {
    value: "Admin",
    label: "Admin",
    hint: "Platform administration (may require invite)",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register, isAuthenticated, isLoading: authLoading } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("Practitioner");
  const [clinicCode, setClinicCode] = useState("HARBOR");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard/appointments");
    }
  }, [authLoading, isAuthenticated, router]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!firstName.trim()) next.firstName = "First name is required.";
    if (!lastName.trim()) next.lastName = "Last name is required.";
    if (!email.trim()) next.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!password) next.password = "Password is required.";
    else if (password.length < 8) {
      next.password = "Password must be at least 8 characters.";
    }
    if (!clinicCode.trim()) next.clinicCode = "Clinic code is required.";
    if (!role) next.role = "Select a role.";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      // register() persists the JWT session (auto sign-in).
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        role,
        clinicCode: clinicCode.trim().toUpperCase(),
      });
      router.replace("/dashboard/appointments");
    } catch (error) {
      // Admin self-registration is rejected by the API — surface that clearly.
      setFormError(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--background)] text-[var(--ink)]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-cyan-700/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(31,138,124,0.12),transparent_45%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center px-4 py-10 lg:px-8">
        <div className="grid w-full items-stretch gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="hidden flex-col justify-between rounded-3xl bg-[var(--sidebar)] p-10 text-[var(--sidebar-ink)] lg:flex">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <p className="font-[family-name:var(--font-display)] text-2xl text-white">
                  CarePulse
                </p>
                <p className="text-xs uppercase tracking-[0.18em] text-teal-100/55">
                  Engine
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h1 className="max-w-md font-[family-name:var(--font-display)] text-4xl leading-tight text-white">
                Create your CarePulse account.
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-teal-50/70">
                Join as a practitioner or patient to access conflict-aware
                scheduling and audited clinical workflows.
              </p>
            </div>

            <p className="text-xs text-teal-100/45">
              Secure registration · JWT session issued on success
            </p>
          </section>

          <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
            <div className="mb-8 lg:hidden">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
                  <Activity className="h-5 w-5" />
                </div>
                <p className="font-[family-name:var(--font-display)] text-xl">CarePulse</p>
              </div>
            </div>

            <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-tight text-[var(--ink)]">
              Sign up
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Tell us who you are and we&apos;ll provision your role-based access.
            </p>

            <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">First name</span>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--background)] py-2.5 pl-9 pr-3 text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
                      placeholder="Noah"
                      autoComplete="given-name"
                    />
                  </div>
                  {fieldErrors.firstName ? (
                    <p className="text-xs text-[var(--danger)]">{fieldErrors.firstName}</p>
                  ) : null}
                </label>

                <label className="block space-y-1.5 text-sm">
                  <span className="font-medium text-[var(--ink)]">Last name</span>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2.5 text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
                    placeholder="Ellis"
                    autoComplete="family-name"
                  />
                  {fieldErrors.lastName ? (
                    <p className="text-xs text-[var(--danger)]">{fieldErrors.lastName}</p>
                  ) : null}
                </label>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Email</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--background)] py-2.5 pl-9 pr-3 text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
                    placeholder="you@clinic.org"
                    autoComplete="email"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="text-xs text-[var(--danger)]">{fieldErrors.email}</p>
                ) : null}
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--background)] py-2.5 pl-9 pr-11 text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--background)]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="text-xs text-[var(--danger)]">{fieldErrors.password}</p>
                ) : null}
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Clinic code</span>
                <input
                  value={clinicCode}
                  onChange={(e) => setClinicCode(e.target.value.toUpperCase())}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2.5 uppercase text-[var(--ink)] outline-none ring-[var(--accent)] focus:ring-2"
                  placeholder="HARBOR"
                  autoComplete="off"
                />
                {fieldErrors.clinicCode ? (
                  <p className="text-xs text-[var(--danger)]">{fieldErrors.clinicCode}</p>
                ) : null}
              </label>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-[var(--ink)]">Role</legend>
                <div className="grid gap-2">
                  {ROLES.map((option) => (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                        role === option.value
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--line)] bg-[var(--background)] hover:border-[var(--accent)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={role === option.value}
                        onChange={() => setRole(option.value)}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-[var(--ink)]">
                          {option.label}
                        </span>
                        <span className="block text-xs text-[var(--ink-muted)]">
                          {option.hint}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                {fieldErrors.role ? (
                  <p className="text-xs text-[var(--danger)]">{fieldErrors.role}</p>
                ) : null}
              </fieldset>

              {formError ? (
                <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">
                  {formError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting || authLoading}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating account…
                  </>
                ) : (
                  "Create account"
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--ink-muted)]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                Log in
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
