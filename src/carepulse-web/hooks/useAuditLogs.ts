"use client";

import { useQuery } from "@tanstack/react-query";
import { getAuditLogs } from "@/lib/api";

export const auditLogKeys = {
  all: ["audit-logs"] as const,
  list: (page: number, pageSize: number) =>
    [...auditLogKeys.all, "list", page, pageSize] as const,
};

/** Fetches paginated audit logs from GET /api/auditlogs. */
export function useAuditLogs(page = 1, pageSize = 100) {
  return useQuery({
    queryKey: auditLogKeys.list(page, pageSize),
    queryFn: () => getAuditLogs({ page, pageSize }),
  });
}
