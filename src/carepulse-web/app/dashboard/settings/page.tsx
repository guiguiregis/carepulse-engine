"use client";

import { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Globe2,
  Loader2,
  Palette,
  ShieldCheck,
} from "lucide-react";
import { useLocalSettings } from "@/hooks/useLocalSettings";
import { cn } from "@/lib/utils";

type TabId = "general" | "notifications" | "security";

const tabs: { id: TabId; label: string }[] = [
  { id: "general", label: "General" },
  { id: "notifications", label: "Notifications" },
  { id: "security", label: "Security / Compliance" },
];

export default function SettingsPage() {
  const [tab, setTab] = useState<TabId>("general");
  const [saved, setSaved] = useState(false);
  const {
    hydrated,
    general,
    notifications,
    security,
    saveGeneral,
    saveNotifications,
    saveSecurity,
  } = useLocalSettings();

  const flashSaved = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[var(--ink-muted)]">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Workspace preferences for theme, alerts, and compliance posture.
          </p>
        </div>
        {saved ? (
          <p className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Saved locally
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:gap-6">
        <nav className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "min-h-[44px] shrink-0 rounded-xl px-4 text-left text-sm font-medium transition",
                tab === item.id
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--line)] bg-white text-[var(--ink)] hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <section className="rounded-2xl border border-[var(--line)] bg-white p-4 md:col-span-2 md:p-8">
          {tab === "general" ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  General settings
                </h2>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">Theme mode</span>
                <select
                  value={general.theme}
                  onChange={(e) => {
                    saveGeneral({
                      ...general,
                      theme: e.target.value as typeof general.theme,
                    });
                    flashSaved();
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="system">System</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
                  <Globe2 className="h-4 w-4 text-[var(--accent)]" />
                  Language
                </span>
                <select
                  value={general.language}
                  onChange={(e) => {
                    saveGeneral({
                      ...general,
                      language: e.target.value as typeof general.language,
                    });
                    flashSaved();
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </label>
            </div>
          ) : null}

          {tab === "notifications" ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Notification preferences
                </h2>
              </div>

              <label className="flex min-h-[44px] items-center justify-between gap-4 rounded-xl border border-[var(--line)] px-4 py-3">
                <span className="text-sm text-[var(--ink)]">
                  Email alerts for new appointments
                </span>
                <input
                  type="checkbox"
                  checked={notifications.emailAppointments}
                  onChange={(e) => {
                    saveNotifications({
                      ...notifications,
                      emailAppointments: e.target.checked,
                    });
                    flashSaved();
                  }}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-4 rounded-xl border border-[var(--line)] px-4 py-3">
                <span className="text-sm text-[var(--ink)]">
                  Email alerts for audit log events
                </span>
                <input
                  type="checkbox"
                  checked={notifications.emailAuditAlerts}
                  onChange={(e) => {
                    saveNotifications({
                      ...notifications,
                      emailAuditAlerts: e.target.checked,
                    });
                    flashSaved();
                  }}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
              </label>
            </div>
          ) : null}

          {tab === "security" ? (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Security &amp; compliance
                </h2>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-[var(--ink)]">
                  Session timeout (minutes)
                </span>
                <input
                  type="number"
                  min={15}
                  max={480}
                  value={security.sessionTimeoutMinutes}
                  onChange={(e) => {
                    saveSecurity({
                      ...security,
                      sessionTimeoutMinutes: Number(e.target.value) || 60,
                    });
                    flashSaved();
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>

              <div className="rounded-xl border border-teal-100 bg-teal-50/60 px-4 py-4 text-sm text-teal-950">
                <p className="font-semibold">HIPAA / PIPEDA data retention</p>
                <p className="mt-1 text-teal-900/80">
                  CarePulse retains immutable audit logs for compliance review.
                  Clinical records follow your organization’s retention schedule
                  and must not be deleted while associated appointments exist.
                </p>
              </div>

              <label className="flex min-h-[44px] items-start gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={security.acknowledgeHipaaRetention}
                  onChange={(e) => {
                    saveSecurity({
                      ...security,
                      acknowledgeHipaaRetention: e.target.checked,
                    });
                    flashSaved();
                  }}
                  className="mt-1 h-5 w-5 accent-[var(--accent)]"
                />
                <span className="text-sm text-[var(--ink)]">
                  I acknowledge the HIPAA/PIPEDA retention notice for this tenant.
                </span>
              </label>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
