"use client";

import { useEffect, useState } from "react";
import type {
  GeneralSettings,
  NotificationPreferences,
  SecuritySettings,
} from "@/lib/types";

const GENERAL_KEY = "carepulse.settings.general";
const NOTIF_KEY = "carepulse.settings.notifications";
const SECURITY_KEY = "carepulse.settings.security";

const defaultGeneral: GeneralSettings = {
  theme: "system",
  language: "en",
};

const defaultNotifications: NotificationPreferences = {
  emailAppointments: true,
  emailAuditAlerts: true,
};

const defaultSecurity: SecuritySettings = {
  sessionTimeoutMinutes: 60,
  acknowledgeHipaaRetention: false,
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

export function useLocalSettings() {
  const [general, setGeneral] = useState<GeneralSettings>(defaultGeneral);
  const [notifications, setNotifications] =
    useState<NotificationPreferences>(defaultNotifications);
  const [security, setSecurity] = useState<SecuritySettings>(defaultSecurity);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setGeneral(readJson(GENERAL_KEY, defaultGeneral));
    setNotifications(readJson(NOTIF_KEY, defaultNotifications));
    setSecurity(readJson(SECURITY_KEY, defaultSecurity));
    setHydrated(true);
  }, []);

  const saveGeneral = (next: GeneralSettings) => {
    setGeneral(next);
    localStorage.setItem(GENERAL_KEY, JSON.stringify(next));
  };

  const saveNotifications = (next: NotificationPreferences) => {
    setNotifications(next);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(next));
  };

  const saveSecurity = (next: SecuritySettings) => {
    setSecurity(next);
    localStorage.setItem(SECURITY_KEY, JSON.stringify(next));
  };

  return {
    hydrated,
    general,
    notifications,
    security,
    saveGeneral,
    saveNotifications,
    saveSecurity,
  };
}
