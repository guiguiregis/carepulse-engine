import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardList, Users } from "lucide-react";

const tiles = [
  {
    href: "/dashboard/appointments",
    title: "Appointments",
    description: "Conflict-aware scheduling and encounter status.",
    icon: CalendarDays,
  },
  {
    href: "/dashboard/patients",
    title: "Patients",
    description: "Directory of active patients in your care network.",
    icon: Users,
  },
  {
    href: "/dashboard/audit-logs",
    title: "Audit Logs",
    description: "Append-only trail of sensitive changes inside this clinic.",
    icon: ClipboardList,
  },
];

export default function DashboardHomePage() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          CarePulse Engine clinical operations overview.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tiles.map(({ href, title, description, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-2xl border border-[var(--line)] bg-white p-4 transition hover:border-teal-200 hover:shadow-sm sm:p-5"
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-[var(--ink)]">{title}</h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">{description}</p>
            <span className="mt-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-[var(--accent)]">
              Open
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
