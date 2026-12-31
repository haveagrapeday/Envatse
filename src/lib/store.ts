import { useSyncExternalStore } from "react";
import { adoptStorage, onAdoptGuestData, ownerKey, subscribeSession } from "./session";

export type BagItem = { id: string; productId: string; ts: number };

export type DropOffRecord = { ts: number; items: number; xp: number };

export type AppState = {
  bag: BagItem[];
  /** Lifetime scanned packages (drives level + challenges) */
  totalPackages: number;
  /** XP waiting to be recorded at the next drop-off */
  pendingXp: number;
  streak: number;
  lastScanDay: string | null;
  recyclingLocation: string | null;
  profileName: string;
  invited: boolean;
  scanChallengeAwarded: boolean;
  dropOffs: DropOffRecord[];
};

const STORAGE_KEY = "birdy-recycle-v1";
export const PACKAGE_CHALLENGE_TARGET = 25;
export const PACKAGE_CHALLENGE_BONUS_XP = 500;
export const INVITE_BONUS_XP = 500;

const initialState: AppState = {
  bag: [],
  totalPackages: 0,
  pendingXp: 0,
  streak: 0,
  lastScanDay: null,
  recyclingLocation: null,
  profileName: "",
  invited: false,
  scanChallengeAwarded: false,
  dropOffs: [],
};

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBagItem(value: unknown): value is BagItem {
  if (!isRecord(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["productId"] === "string" &&
    typeof value["ts"] === "number" &&
    Number.isFinite(value["ts"])
  );
}

function isDropOffRecord(value: unknown): value is DropOffRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value["ts"] === "number" &&
    Number.isFinite(value["ts"]) &&
    typeof value["items"] === "number" &&
    Number.isFinite(value["items"]) &&
    typeof value["xp"] === "number" &&
    Number.isFinite(value["xp"])
  );
}

function nonNegativeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function parseState(raw: string): AppState {
  try {
    const saved: unknown = JSON.parse(raw);
    if (!isRecord(saved)) return initialState;
    const totalPackages = nonNegativeNumber(saved["totalPackages"], 0);
    const bag = Array.isArray(saved["bag"]) ? saved["bag"].filter(isBagItem) : [];
    const dropOffs = Array.isArray(saved["dropOffs"])
      ? saved["dropOffs"].filter(isDropOffRecord)
      : [];
    const recyclingLocation =
      typeof saved["recyclingLocation"] === "string"
        ? saved["recyclingLocation"].trim() || null
        : null;
    return {
      bag,
      totalPackages,
      pendingXp: nonNegativeNumber(saved["pendingXp"], 0),
      streak: nonNegativeNumber(saved["streak"], 0),
      lastScanDay: typeof saved["lastScanDay"] === "string" ? saved["lastScanDay"] : null,
      recyclingLocation,
      profileName: typeof saved["profileName"] === "string" ? saved["profileName"].trim() : "",
      invited: saved["invited"] === true,
      // Older saves did not track challenge claims; don't award old scans again.
      scanChallengeAwarded:
        typeof saved["scanChallengeAwarded"] === "boolean"
          ? saved["scanChallengeAwarded"]
          : totalPackages >= PACKAGE_CHALLENGE_TARGET,
      dropOffs,
    };
  } catch {
    return initialState;
  }
}

// One entry per owner (guest or account), so no one reads another user's progress.
/** Holds state that could not be written to storage (private mode). */
const memory = new Map<string, AppState>();
let cache: { key: string; raw: string | null; state: AppState } | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

subscribeSession(emit);
onAdoptGuestData((userId) => adoptStorage(STORAGE_KEY, userId));

function getSnapshot(): AppState {
  if (typeof window === "undefined") return initialState;
  const key = ownerKey(STORAGE_KEY);
  if (key === null) return initialState;
  const unsaved = memory.get(key);
  if (unsaved) return unsaved;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return initialState;
  }
  if (!cache || cache.key !== key || cache.raw !== raw) {
    cache = { key, raw, state: raw === null ? initialState : parseState(raw) };
  }
  return cache.state;
}

function setState(next: AppState) {
  const key = ownerKey(STORAGE_KEY);
  if (key === null) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    memory.delete(key);
  } catch {
    memory.set(key, next);
  }
  emit();
}

function getServerSnapshot(): AppState {
  return initialState;
}

export function transitionScan(
  current: AppState,
  productId: string,
  xp: number,
  now: number,
  id: string,
): AppState {
  const today = dayKey(now);
  const yesterday = dayKey(now - 86_400_000);
  let streak = current.streak;
  if (current.lastScanDay !== today) {
    streak = current.lastScanDay === yesterday ? current.streak + 1 : 1;
  }
  const totalPackages = current.totalPackages + 1;
  const awardChallenge = !current.scanChallengeAwarded && totalPackages >= PACKAGE_CHALLENGE_TARGET;
  return {
    ...current,
    bag: [...current.bag, { id, productId, ts: now }],
    totalPackages,
    pendingXp: current.pendingXp + xp + (awardChallenge ? PACKAGE_CHALLENGE_BONUS_XP : 0),
    streak,
    lastScanDay: today,
    scanChallengeAwarded: current.scanChallengeAwarded || awardChallenge,
  };
}

export function transitionDropOff(current: AppState, now: number): AppState {
  if (current.bag.length === 0) return current;
  return {
    ...current,
    dropOffs: [...current.dropOffs, { ts: now, items: current.bag.length, xp: current.pendingXp }],
    bag: [],
    pendingXp: 0,
  };
}

export function scanItem(productId: string, xp: number): void {
  if (!Number.isFinite(xp) || xp < 0) return;
  const now = Date.now();
  const id = `${now}-${Math.random().toString(36).slice(2, 8)}`;
  setState(transitionScan(getSnapshot(), productId, xp, now, id));
}

export function dropOff(): boolean {
  const state = getSnapshot();
  if (state.bag.length === 0) return false;
  setState(transitionDropOff(state, Date.now()));
  return true;
}

export function setRecyclingLocation(location: string): void {
  setState({ ...getSnapshot(), recyclingLocation: location.trim() || null });
}

export function setProfileName(name: string): void {
  setState({ ...getSnapshot(), profileName: name.trim() });
}

export function inviteFriend(): boolean {
  const state = getSnapshot();
  if (state.invited) return false;
  setState({ ...state, invited: true, pendingXp: state.pendingXp + INVITE_BONUS_XP });
  return true;
}

export function resetProgress(): void {
  setState(initialState);
}

/** Level 1 starts at 0 packages; every 10 packages is a new level. */
export function levelFor(totalPackages: number): { level: number; progress: number } {
  const level = Math.floor(totalPackages / 10) + 1;
  return { level, progress: (totalPackages % 10) / 10 };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
