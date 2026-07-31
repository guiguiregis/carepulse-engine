"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/dashboard/patients", label: "Patients", icon: Users },
  { href: "/dashboard/audit-logs", label: "Audit Logs", icon: ClipboardList },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function roleBadgeLabel(role: string) {
  if (role === "Practitioner") return "Senior Practitioner";
  if (role === "Admin") return "Platform Admin";
  return role;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[var(--ink-muted)]">
        <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
          Verifying session…
        </div>
      </div>
    );
  }

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)]">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-white/10 bg-[var(--sidebar)] text-[var(--sidebar-ink)]">
        <div className="flex items-center gap-3 px-5 py-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-lg shadow-teal-950/40">
            <Activity className="h-5 w-5" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-display)] text-lg leading-none tracking-tight text-white">
              CarePulse
            </p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-teal-100/55">
              Engine
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 pb-6">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-100/40">
            Navigation
          </p>

          {navItems.map(({ href, label, icon: Icon, ...rest }) => {
            const exact = "exact" in rest ? rest.exact : false;
            const active = isActive(pathname, href, exact);

            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-teal-50/65 hover:bg-white/5 hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-r-full bg-[var(--accent-soft)] transition-opacity duration-200",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  className={cn(
                    "h-4 w-4 transition-colors duration-200",
                    active
                      ? "text-[var(--accent-soft)]"
                      : "text-teal-100/45 group-hover:text-teal-100",
                  )}
                />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className="inline-flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-teal-50/70 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-[var(--line)] bg-[var(--surface)]/90 px-6 backdrop-blur-md">
          <label className="relative hidden min-w-0 flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              placeholder="Search patients, appointments, audit events…"
              className="w-full max-w-xl rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] outline-none ring-[var(--accent)] placeholder:text-slate-400 focus:ring-2"
            />
          </label>

          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              className="relative rounded-full p-2 text-[var(--ink-muted)] transition hover:bg-white hover:text-[var(--ink)]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            </button>

            <div className="flex items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-3 ring-1 ring-[var(--line)]">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-ink)]">
                {initials || "CP"}
              </div>
              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-sm font-semibold text-[var(--ink)]">
                  {user.fullName}
                </p>
                <span className="mt-0.5 inline-flex items-center rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800 ring-1 ring-inset ring-teal-200">
                  {roleBadgeLabel(user.role)}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="px-6 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
