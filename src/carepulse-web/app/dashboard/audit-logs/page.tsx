"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useAuditLogs } from "@/hooks/useAuditLogs";
import { getApiErrorMessage } from "@/lib/api";
import type { AuditAction, AuditLog } from "@/lib/types";
import { cn, formatLocalTimestamp } from "@/lib/utils";

const actionStyles: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  UPDATE: "bg-sky-50 text-sky-900 ring-sky-200",
  DELETE: "bg-rose-50 text-rose-900 ring-rose-200",
};

function ActionBadge({ action }: { action: AuditAction }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide ring-1 ring-inset",
        actionStyles[action] ?? "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {action}
    </span>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
      <div className="space-y-3 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-10 animate-pulse rounded-lg bg-slate-100"
            style={{ animationDelay: `${i * 50}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

function LocalTimestamp({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatLocalTimestamp(iso)}
    </time>
  );
}

function shortenId(id: string) {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

function matchesSearch(log: AuditLog, term: string) {
  if (!term) return true;
  const email = (log.userEmail ?? "").toLowerCase();
  const entity = log.entityName.toLowerCase();
  return email.includes(term) || entity.includes(term);
}

export default function AuditLogsRoute() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <AuditLogsPage />
    </Suspense>
  );
}

function AuditLogsPage() {
  const params = useSearchParams();
  const queryFromUrl = params.get("q") ?? "";
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState(queryFromUrl);
  const [debouncedSearch, setDebouncedSearch] = useState(queryFromUrl);
  const [appliedQuery, setAppliedQuery] = useState(queryFromUrl);
  if (queryFromUrl !== appliedQuery) {
    setAppliedQuery(queryFromUrl);
    setSearchInput(queryFromUrl);
    setDebouncedSearch(queryFromUrl);
  }
  const pageSize = 100;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAuditLogs(page, pageSize);

  const items = data?.items ?? [];
  const filtered = useMemo(
    () => items.filter((log) => matchesSearch(log, debouncedSearch)),
    [items, debouncedSearch],
  );

  const totalPages = data?.totalPages ?? 0;
  const totalCount = data?.totalCount ?? 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-teal-900 ring-1 ring-inset ring-teal-200 sm:text-xs">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Clinic audit log</span>
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
              Audit Trail
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[var(--ink-muted)]">
              Immutable timeline of CREATE, UPDATE, and DELETE actions across
              CarePulse clinical and identity records.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)] transition hover:bg-slate-50 sm:w-auto"
        >
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
          Refresh
        </button>
      </div>

      <label className="relative block w-full max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Filter by user email or entity name…"
          className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-3 text-sm text-[var(--ink)] outline-none ring-[var(--accent)] placeholder:text-slate-400 focus:ring-2"
        />
      </label>

      {isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to load audit logs</p>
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
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[var(--line)] bg-white px-4 py-12 text-center text-[var(--ink-muted)]">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[var(--accent)] ring-1 ring-teal-100">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <p>
                  {debouncedSearch
                    ? `No audit events match “${searchInput.trim()}”.`
                    : "No audit events recorded yet."}
                </p>
              </div>
            ) : (
              filtered.map((log) => (
                <article
                  key={log.id}
                  className="rounded-2xl border border-[var(--line)] bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--ink)]">
                        <LocalTimestamp iso={log.timestamp} />
                      </p>
                      <p className="mt-1 truncate text-sm text-[var(--ink-muted)]">
                        {log.userEmail || "system"}
                      </p>
                    </div>
                    <ActionBadge action={log.action} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                        Entity
                      </dt>
                      <dd className="font-medium text-[var(--ink)]">
                        {log.entityName}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                        Entity ID
                      </dt>
                      <dd>
                        <code
                          title={log.entityId}
                          className="rounded-md bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-[var(--ink-muted)] ring-1 ring-inset ring-slate-200"
                        >
                          {shortenId(log.entityId)}
                        </code>
                      </dd>
                    </div>
                  </dl>
                </article>
              ))
            )}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-[var(--line)] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[var(--table-head)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">User Email</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Entity ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-16 text-center text-[var(--ink-muted)]">
                        {debouncedSearch
                          ? `No audit events match “${searchInput.trim()}”.`
                          : "No audit events recorded yet."}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((log) => (
                      <tr key={log.id} className="transition hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-[var(--ink)]">
                          <LocalTimestamp iso={log.timestamp} />
                        </td>
                        <td className="px-4 py-3.5 text-[var(--ink-muted)]">
                          {log.userEmail || (
                            <span className="italic text-slate-400">system</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <ActionBadge action={log.action} />
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[var(--ink)]">
                          {log.entityName}
                        </td>
                        <td className="px-4 py-3.5">
                          <code
                            title={log.entityId}
                            className="rounded-md bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-[var(--ink-muted)] ring-1 ring-inset ring-slate-200"
                          >
                            {shortenId(log.entityId)}
                          </code>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-[var(--line)] px-4 py-3 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
              <p>
                Showing {filtered.length}
                {debouncedSearch ? " matching" : ""} of {items.length} on this page
                {totalCount > 0 ? ` · ${totalCount} total events` : ""}
              </p>

              {totalPages > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-3 font-medium text-[var(--ink)] hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="tabular-nums">
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || isFetching}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-3 font-medium text-[var(--ink)] hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-2 md:hidden">
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="shrink-0 text-xs tabular-nums text-[var(--ink-muted)]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
