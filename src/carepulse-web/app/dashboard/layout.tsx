"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  CalendarDays,
  ClipboardList,
  Stethoscope,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { useAuth } from "@/context/AuthContext";
import { ThemeSync } from "@/hooks/useUserSettings";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/dashboard/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/dashboard/patients", label: "Patients", icon: Users },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/audit-logs", label: "Audit Logs", icon: ClipboardList },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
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

function SidebarNav({
  pathname,
  onNavigate,
  role,
}: {
  pathname: string;
  onNavigate?: () => void;
  role?: string;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3 pb-6">
      <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-100/40">
        Navigation
      </p>

      {navItems
        .filter(
          (item) =>
            role !== "Patient" ||
            (item.href !== "/dashboard/patients" && item.href !== "/dashboard/audit-logs"),
        )
        .map(({ href, label, icon: Icon, ...rest }) => {
        const exact = "exact" in rest ? rest.exact : false;
        const active = isActive(pathname, href, exact);

        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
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
                "h-4 w-4 shrink-0 transition-colors duration-200",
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
  );
}

function BrandMark({ clinicName }: { clinicName?: string }) {
  return (
    <div className="flex items-center gap-3 px-5 py-5 lg:py-6">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-lg shadow-teal-950/40">
        <Activity className="h-5 w-5" strokeWidth={2.25} />
      </div>
      <div className="min-w-0">
        <p className="font-[family-name:var(--font-display)] text-lg leading-none tracking-tight text-white">
          CarePulse
        </p>
        <p className="mt-1 truncate text-[11px] uppercase tracking-[0.18em] text-teal-100/55">
          {clinicName || "Engine"}
        </p>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setMobileNavOpen(false);
  }

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileNavOpen]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 text-[var(--ink-muted)]">
        <div className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-sm">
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

  const signOut = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--ink)]">
      <ThemeSync />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-[var(--sidebar)] text-[var(--sidebar-ink)] lg:flex">
        <BrandMark clinicName={user.clinicName} />
        <SidebarNav pathname={pathname} role={user.role} />
        <div className="border-t border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={signOut}
            className="inline-flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-teal-50/70 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside
            className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-[var(--sidebar)] text-[var(--sidebar-ink)] shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
          >
            <div className="flex items-center justify-between gap-2 pr-3">
              <BrandMark clinicName={user.clinicName} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-teal-50/80 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav
              pathname={pathname}
              role={user.role}
              onNavigate={() => setMobileNavOpen(false)}
            />
            <div className="border-t border-white/10 px-5 py-4">
              <button
                type="button"
                onClick={signOut}
                className="inline-flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-teal-50/70 transition hover:bg-white/5 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/90 backdrop-blur-md">
          <div className="flex min-h-16 items-center gap-2 px-4 py-2 sm:gap-3 md:px-6">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--line)] bg-white text-[var(--ink)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-display)] text-base tracking-tight text-[var(--ink)] md:hidden">
                {user.clinicName || "CarePulse"}
              </p>
              {user.role === "Patient" ? null : (
                <div className="hidden min-w-0 md:block">
                  <GlobalSearch />
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <NotificationBell />

              <Link
                href="/dashboard/profile"
                className="flex max-w-[11rem] items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-2 ring-1 ring-[var(--line)] transition hover:bg-slate-50 sm:max-w-none sm:gap-3 sm:pr-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-ink)]">
                  {initials || "CP"}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--ink)] sm:text-sm">
                    {user.fullName}
                  </p>
                  <span className="mt-0.5 inline-flex max-w-full truncate rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800 ring-1 ring-inset ring-teal-200">
                    {roleBadgeLabel(user.role)}
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </header>

        <main className="px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
