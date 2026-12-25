import { useSyncExternalStore } from "react";

/** On-device preferences. Stands in for a backend; passwords are never stored here. */
export type NotificationMode = "email" | "inApp" | "off";

export type Settings = {
  phone: string;
  email: string;
  emailVerified: boolean;
  area: string;
  notifications: NotificationMode;
  showName: boolean;
  shareStats: boolean;
  personalisedTips: boolean;
  locationServices: boolean;
  cameraAccess: boolean;
  tracking: boolean;
};

const STORAGE_KEY = "birdy-recycle-settings-v1";

export const DEFAULT_SETTINGS: Settings = {
  phone: "",
  email: "",
  emailVerified: false,
  area: "",
  notifications: "email",
  showName: true,
  shareStats: false,
  personalisedTips: false,
  locationServices: false,
  cameraAccess: true,
  tracking: false,
};

function parse(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return DEFAULT_SETTINGS;
    const record = saved as Record<string, unknown>;
    // Keep only known keys whose stored type matches the default.
    const entries = Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [
      key,
      typeof record[key] === typeof fallback ? record[key] : fallback,
    ]);
    const settings = Object.fromEntries(entries) as Settings;
    if (!["email", "inApp", "off"].includes(settings.notifications)) {
      settings.notifications = DEFAULT_SETTINGS.notifications;
    }
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let cache: { raw: string | null; settings: Settings } | null = null;
const listeners = new Set<() => void>();

/** Current settings, read straight from storage (safe to call inside effects). */
export function getSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cache?.settings ?? DEFAULT_SETTINGS;
  }
  if (!cache || cache.raw !== raw) cache = { raw, settings: parse(raw) };
  return cache.settings;
}

export function updateSettings(patch: Partial<Settings>): void {
  const settings = { ...getSettings(), ...patch };
  const raw = JSON.stringify(settings);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    cache = { raw, settings };
  } catch {
    // Storage unavailable (private mode): keep the change in memory only.
    cache = { raw: cache?.raw ?? null, settings };
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, () => DEFAULT_SETTINGS);
}
