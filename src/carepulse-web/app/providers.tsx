"use client";

import { useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { clinicCacheKey, shouldClearClinicCache } from "@/lib/session-cache";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ThemeBoot } from "@/hooks/useUserSettings";

function SessionCacheReset() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const clinicKey = clinicCacheKey(user?.clinicId);
  const previous = useRef(clinicKey);

  useEffect(() => {
    if (!shouldClearClinicCache(previous.current, clinicKey)) return;
    previous.current = clinicKey;
    queryClient.clear();
  }, [clinicKey, queryClient]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <SessionCacheReset />
        <ThemeBoot />
        {children}
      </QueryClientProvider>
    </AuthProvider>
  );
}
