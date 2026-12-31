import { useSyncExternalStore } from "react";
import { adoptStorage, onAdoptGuestData, ownerKey, subscribeSession } from "./session";

/** On-device preferences. Stands in for a backend; passwords are never stored here. */
export type NotificationMode = "email" | "inApp" | "off";

export type Settings = {
  phone: string;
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

/** Holds settings that could not be written to storage (private mode). */
const memory = new Map<string, Settings>();
let cache: { key: string; raw: string | null; settings: Settings } | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

subscribeSession(emit);
onAdoptGuestData((userId) => adoptStorage(STORAGE_KEY, userId));

/** Current user's settings, read straight from storage (safe to call inside effects). */
export function getSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  const key = ownerKey(STORAGE_KEY);
  if (key === null) return DEFAULT_SETTINGS;
  const unsaved = memory.get(key);
  if (unsaved) return unsaved;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!cache || cache.key !== key || cache.raw !== raw) {
    cache = { key, raw, settings: parse(raw) };
  }
  return cache.settings;
}

export function updateSettings(patch: Partial<Settings>): void {
  const key = ownerKey(STORAGE_KEY);
  if (key === null) return;
  const settings = { ...getSettings(), ...patch };
  try {
    window.localStorage.setItem(key, JSON.stringify(settings));
    memory.delete(key);
  } catch {
    memory.set(key, settings);
  }
  emit();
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
