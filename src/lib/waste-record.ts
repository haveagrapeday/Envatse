import { useSyncExternalStore } from "react";
import { onAdoptGuestData, ownerKey, subscribeSession } from "./session";

export const MAX_PHOTOS = 6;
export const DEFAULT_ECOSYSTEM = "ชายหาด";

export const ECOSYSTEMS = [
  { value: "ชายหาด", en: "Beach" },
  { value: "ป่าชายเลน", en: "Mangrove" },
  { value: "แนวปะการัง", en: "Coral reef" },
  { value: "แม่น้ำและลำคลอง", en: "River and canal" },
  { value: "ป่าบก", en: "Forest" },
  { value: "ชุมชน", en: "Community" },
  { value: "อื่น ๆ", en: "Other" },
] as const;

export const WASTE_GROUPS = [
  {
    th: "พลาสติก",
    en: "Plastic",
    types: [
      { id: "pet-bottle", th: "ขวดพลาสติก PET", en: "PET bottle" },
      { id: "bottle-cap", th: "ฝาขวด", en: "Bottle cap" },
      { id: "plastic-bag", th: "ถุงพลาสติก", en: "Plastic bag" },
      { id: "straw", th: "หลอด", en: "Straw" },
      { id: "foam-box", th: "กล่องโฟม", en: "Foam box" },
    ],
  },
  {
    th: "แก้ว",
    en: "Glass",
    types: [{ id: "glass-bottle", th: "ขวดแก้ว", en: "Glass bottle" }],
  },
  {
    th: "โลหะ",
    en: "Metal",
    types: [{ id: "can", th: "กระป๋อง", en: "Can" }],
  },
  {
    th: "กระดาษ",
    en: "Paper",
    types: [{ id: "paper", th: "กระดาษและกล่องกระดาษ", en: "Paper and cardboard" }],
  },
  {
    th: "ประมง",
    en: "Fishing gear",
    types: [{ id: "fishing-net", th: "อวนและเชือก", en: "Net and rope" }],
  },
  {
    th: "อันตราย",
    en: "Hazardous",
    types: [
      { id: "cigarette-butt", th: "ก้นบุหรี่", en: "Cigarette butt" },
      { id: "battery", th: "ถ่านและแบตเตอรี่", en: "Battery" },
    ],
  },
  {
    th: "อื่น ๆ",
    en: "Other",
    types: [{ id: "other", th: "ขยะอื่น ๆ", en: "Other waste" }],
  },
] as const;

export function findWasteType(id: string) {
  for (const group of WASTE_GROUPS) {
    const type = group.types.find((t) => t.id === id);
    if (type) return { group, type };
  }
  return null;
}

/** Row values stay as strings while the user is typing. */
export type WasteRow = { id: string; typeId: string; count: string; weightKg: string };

export type Photo = { id: string; name: string; url: string };

export type WasteDraft = {
  date: string;
  time: string;
  ecosystem: string;
  location: string;
  activity: string;
  rows: WasteRow[];
};

export type WasteRecord = {
  id: string;
  date: string;
  time: string;
  ecosystem: string;
  location: string;
  activity: string;
  rows: { id: string; typeId: string; count: number; weightKg: number }[];
  totalCount: number;
  totalKg: number;
  photos: Photo[];
};

export type RowErrors = Partial<Record<"typeId" | "count" | "weightKg", true>>;

export type DraftErrors = {
  date?: "required" | "future";
  time?: "required" | "future";
  ecosystem?: true;
  location?: true;
  /** Keyed by row id */
  rows: Record<string, RowErrors>;
};

export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyRow(): WasteRow {
  return { id: newId(), typeId: "", count: "", weightKg: "" };
}

/** Local (not UTC) values in the format date and time inputs expect. */
export function localDateTime(now: Date): { date: string; time: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

const validCount = (value: string) => Number.isInteger(Number(value)) && Number(value) > 0;
const validWeight = (value: string) => Number.isFinite(Number(value)) && Number(value) > 0;

/** Sums only the valid values, so totals stay readable while rows are half filled. */
export function totals(rows: WasteRow[]): { count: number; kg: number } {
  let count = 0;
  let kg = 0;
  for (const row of rows) {
    if (validCount(row.count)) count += Number(row.count);
    if (validWeight(row.weightKg)) kg += Number(row.weightKg);
  }
  // Round to grams to hide floating point noise (0.1 + 0.2).
  return { count, kg: Math.round(kg * 1000) / 1000 };
}

export function validateDraft(draft: WasteDraft, now: Date): DraftErrors {
  const errors: DraftErrors = { rows: {} };
  const current = localDateTime(now);

  if (!draft.date) errors.date = "required";
  else if (draft.date > current.date) errors.date = "future";

  if (!draft.time) errors.time = "required";
  else if (draft.date === current.date && draft.time > current.time) errors.time = "future";

  if (!draft.ecosystem) errors.ecosystem = true;
  if (!draft.location.trim()) errors.location = true;

  for (const row of draft.rows) {
    const rowErrors: RowErrors = {};
    if (!findWasteType(row.typeId)) rowErrors.typeId = true;
    if (!validCount(row.count)) rowErrors.count = true;
    if (!validWeight(row.weightKg)) rowErrors.weightKg = true;
    if (Object.keys(rowErrors).length > 0) errors.rows[row.id] = rowErrors;
  }
  return errors;
}

export function hasErrors(errors: DraftErrors): boolean {
  const { rows, ...fields } = errors;
  return Object.keys(fields).length > 0 || Object.keys(rows).length > 0;
}

export function toRecord(draft: WasteDraft, photos: Photo[]): WasteRecord {
  const sum = totals(draft.rows);
  return {
    id: newId(),
    date: draft.date,
    time: draft.time,
    ecosystem: draft.ecosystem,
    location: draft.location.trim(),
    activity: draft.activity.trim(),
    rows: draft.rows.map((row) => ({
      id: row.id,
      typeId: row.typeId,
      count: Number(row.count),
      weightKg: Number(row.weightKg),
    })),
    totalCount: sum.count,
    totalKg: sum.kg,
    photos,
  };
}

/**
 * Mock history until there is a backend: kept in memory per owner, so it survives
 * moving between pages but is cleared by a reload.
 */
const HISTORY_KEY = "waste-history";
const histories = new Map<string, WasteRecord[]>();
const emptyHistory: WasteRecord[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

subscribeSession(emit);
onAdoptGuestData((userId) => {
  const guest = histories.get(HISTORY_KEY);
  const account = `${HISTORY_KEY}:${userId}`;
  if (!guest || histories.has(account)) return;
  histories.set(account, guest);
  histories.delete(HISTORY_KEY);
});

function snapshot(): WasteRecord[] {
  const key = ownerKey(HISTORY_KEY);
  return (key !== null && histories.get(key)) || emptyHistory;
}

/** Key of the current user's history; capture it before any delayed save. */
export function historyOwner(): string | null {
  return ownerKey(HISTORY_KEY);
}

export function addWasteRecord(record: WasteRecord, owner = historyOwner()): void {
  if (owner === null) return;
  histories.set(owner, [record, ...(histories.get(owner) ?? [])]);
  emit();
}

export function useWasteHistory(): WasteRecord[] {
  return useSyncExternalStore(subscribe, snapshot, () => emptyHistory);
}
