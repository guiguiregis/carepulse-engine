"use client";

import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/useNotifications";
import { getApiErrorMessage } from "@/lib/api";
import { cn, formatLocalTimestamp } from "@/lib/utils";

export default function NotificationsPage() {
  const { data: notifications = [], isLoading, isError, error, refetch } =
    useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--ink)] sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Appointment confirmations, profile updates, and compliance alerts.
          </p>
        </div>
        <button
          type="button"
          disabled={unread === 0 || markAll.isPending}
          onClick={() => void markAll.mutateAsync()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium text-[var(--ink)] hover:bg-slate-50 disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4" />
          Mark all as read
        </button>
      </div>

      {isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4" />
            <div>
              <p className="font-semibold">Unable to load notifications</p>
              <p className="mt-1">{getApiErrorMessage(error)}</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-rose-900 px-3 text-xs font-semibold text-white"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-[var(--ink-muted)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
          Loading notifications…
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-white px-4 py-16 text-center text-[var(--ink-muted)]">
          <Bell className="mx-auto h-8 w-8 text-[var(--accent)]" />
          <p className="mt-3">You’re all caught up. No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <article
              key={item.id}
              className={cn(
                "rounded-2xl border border-[var(--line)] bg-white p-4 md:p-5",
                !item.isRead && "ring-1 ring-teal-100",
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[var(--ink)]">{item.title}</h2>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                      {item.type}
                    </span>
                    {!item.isRead ? (
                      <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800">
                        Unread
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">{item.message}</p>
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    {formatLocalTimestamp(item.createdAt)}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:w-40">
                  {item.link ? (
                    <Link
                      href={item.link}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--line)] px-3 text-sm font-medium text-[var(--ink)] hover:bg-slate-50"
                    >
                      Open
                    </Link>
                  ) : null}
                  {!item.isRead ? (
                    <button
                      type="button"
                      disabled={markRead.isPending}
                      onClick={() => void markRead.mutateAsync(item.id)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent)] px-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
