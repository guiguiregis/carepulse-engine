"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();

  const [email, setEmail] = useState("admin@carepulse.local");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard/appointments");
    }
  }, [authLoading, isAuthenticated, router]);

  const validate = () => {
    const next: typeof fieldErrors = {};
    if (!email.trim()) next.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Enter a valid email address.";
    }
    if (!password) next.password = "Password is required.";
    else if (password.length < 8) {
      next.password = "Password must be at least 8 characters.";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const next = searchParams.get("next") || "/dashboard/appointments";
      router.replace(
        next.startsWith("/dashboard") ? next : "/dashboard/appointments",
      );
    } catch (error) {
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
        <div className="grid w-full items-stretch gap-8 lg:grid-cols-[1.1fr_0.9fr]">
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
                Secure clinical workflows, built for modern care teams.
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-teal-50/70">
                Sign in to manage appointments, patients, and compliance audit
                trails with JWT-backed role access.
              </p>
            </div>

            <p className="text-xs text-teal-100/45">
              Clinic-isolated records · Role-based access · Audit trail
            </p>
          </section>

          <section className="rounded-3xl border border-[var(--line)] bg-white/90 p-6 shadow-sm backdrop-blur sm:p-8">
            <div className="mb-8 lg:hidden">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
                  <Activity className="h-5 w-5" />
                </div>
                <p className="font-[family-name:var(--font-display)] text-xl">
                  CarePulse
                </p>
              </div>
            </div>

            <h2 className="font-[family-name:var(--font-display)] text-3xl tracking-tight">
              Sign in
            </h2>
            <div className="mt-2 space-y-2 text-sm text-[var(--ink-muted)]">
              <p>Demo data is fake. Shared password: ChangeMe_Admin!234</p>
              <p>
                Harbor Health — admin admin@carepulse.local, practitioner
                maya.chen@carepulse.local, patient elena.vasquez@carepulse.local.
              </p>
              <p>
                Northside Clinic — admin north.admin@carepulse.local, practitioner
                ruth.nguyen@carepulse.local, patient priya.shah@carepulse.local.
              </p>
            </div>

            <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Email</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-3 outline-none ring-[var(--accent)] focus:ring-2"
                    placeholder="you@clinic.org"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="text-xs text-rose-600">{fieldErrors.email}</p>
                ) : null}
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-11 outline-none ring-[var(--accent)] focus:ring-2"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-slate-50"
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
                  <p className="text-xs text-rose-600">{fieldErrors.password}</p>
                ) : null}
              </label>

              {formError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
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
                    Signing in…
                  </>
                ) : (
                  "Sign in to dashboard"
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--ink-muted)]">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                Sign up
              </Link>
            </p>

          </section>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-[var(--ink-muted)]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading sign-in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
