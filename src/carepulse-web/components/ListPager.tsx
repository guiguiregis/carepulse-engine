"use client";

export function ListPager({
  page,
  totalPages,
  totalCount,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalCount: number;
  onPage: (page: number) => void;
}) {
  const label = `${totalCount} record${totalCount === 1 ? "" : "s"}`;

  if (totalPages <= 1) {
    return <p className="text-xs text-[var(--ink-muted)]">{label}</p>;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-[var(--ink-muted)]">
        Page {page} of {totalPages} · {label}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)] disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-medium text-[var(--ink)] disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
