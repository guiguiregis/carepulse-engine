"use client";

import { useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/context/AuthContext";

function SessionCacheReset() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const clinicKey = user?.clinicId ?? "signed-out";
  const previous = useRef(clinicKey);

  useEffect(() => {
    if (previous.current === clinicKey) return;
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
        {children}
      </QueryClientProvider>
    </AuthProvider>
  );
}
