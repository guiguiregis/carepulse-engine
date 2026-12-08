"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getUserSettings, updateUserSettings } from "@/lib/api";
import type { UserSettings } from "@/lib/types";

export const settingsKeys = {
  all: ["settings"] as const,
};

export function useUserSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: getUserSettings,
  });
}

export function useUpdateUserSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UserSettings) => updateUserSettings(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(settingsKeys.all, data);
      applyTheme(data.theme);
    },
  });
}

export function applyTheme(theme: UserSettings["theme"]) {
  if (typeof document === "undefined") return;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
  document.documentElement.dataset.theme = resolved;
}

export function ThemeSync() {
  const { data } = useUserSettings();

  useEffect(() => {
    if (!data) return;
    applyTheme(data.theme);

    if (data.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [data]);

  return null;
}
