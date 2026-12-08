"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { searchClinic } from "@/lib/api";
import type { SearchHit, SearchResults } from "@/lib/types";

const empty: SearchResults = {
  patients: [],
  appointments: [],
  auditLogs: [],
};

function groups(results: SearchResults) {
  return [
    { label: "Patients", items: results.patients },
    { label: "Appointments", items: results.appointments },
    { label: "Audit", items: results.auditLogs },
  ].filter((group) => group.items.length > 0);
}

export function GlobalSearch() {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>(empty);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await searchClinic(term);
        setResults(data);
        setOpen(true);
      } catch {
        setResults(empty);
        setError("Search is unavailable right now.");
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const term = query.trim();
  const resultGroups = term.length < 2 ? [] : groups(results);
  const showPanel = open && term.length >= 2;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <label className="relative block min-w-0">
        <span className="sr-only">Search this clinic</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          type="search"
          value={query}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder="Search patients, appointments, audit events…"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="min-h-[44px] w-full max-w-xl rounded-xl border border-[var(--line)] bg-white py-2.5 pl-9 pr-10 text-sm text-[var(--ink)] outline-none ring-[var(--accent)] placeholder:text-slate-400 focus:ring-2"
        />
        {loading ? (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--ink-muted)]" />
        ) : null}
      </label>

      {showPanel ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-2 max-h-80 max-w-xl overflow-auto rounded-2xl border border-[var(--line)] bg-white p-2 shadow-lg"
        >
          {error ? (
            <p className="px-3 py-2 text-sm text-rose-700">{error}</p>
          ) : resultGroups.length === 0 && !loading ? (
            <p className="px-3 py-2 text-sm text-[var(--ink-muted)]">
              No matches in this clinic.
            </p>
          ) : (
            resultGroups.map((group) => (
              <div key={group.label} className="py-1">
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  {group.label}
                </p>
                {group.items.map((hit) => (
                  <SearchRow
                    key={`${hit.kind}-${hit.id}`}
                    hit={hit}
                    onNavigate={() => {
                      setOpen(false);
                      setQuery("");
                    }}
                  />
                ))}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

function SearchRow({ hit, onNavigate }: { hit: SearchHit; onNavigate: () => void }) {
  return (
    <Link
      href={hit.href}
      role="option"
      onClick={onNavigate}
      className="flex min-h-[44px] flex-col justify-center rounded-xl px-3 py-2 hover:bg-slate-50"
    >
      <span className="text-sm font-medium text-[var(--ink)]">{hit.title}</span>
      <span className="truncate text-xs text-[var(--ink-muted)]">{hit.subtitle}</span>
    </Link>
  );
}
