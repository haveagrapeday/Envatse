import { useCallback, useSyncExternalStore } from "react";

export type Lang = "th" | "en";
export type Text = { en: string; th: string };

export const LANG_STORAGE_KEY = "birdy-recycle-lang";
export const DEFAULT_LANG: Lang = "th";

// Starts at the default so the server render and the first client render match.
// loadLang() applies the saved choice once the app has mounted.
let current: Lang = DEFAULT_LANG;
const listeners = new Set<() => void>();

function apply(lang: Lang) {
  if (lang === current) return;
  current = lang;
  listeners.forEach((listener) => listener());
}

export function getLang(): Lang {
  return current;
}

export function loadLang(): void {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    apply(saved === "en" || saved === "th" ? saved : DEFAULT_LANG);
  } catch {
    // Storage unavailable: keep the current choice.
  }
}

export function setLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Storage unavailable: the choice lasts until the page is closed.
  }
  apply(lang);
}

export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, () => DEFAULT_LANG);
}

/** Text in the current language, for use outside React rendering. */
export function translate(en: string, th: string): string {
  return current === "th" ? th : en;
}

/** Text in the current language; re-renders the component when the language changes. */
export function useT() {
  const lang = useLang();
  return useCallback((en: string, th: string) => (lang === "th" ? th : en), [lang]);
}

export const BINS = {
  recyclable: {
    en: "Recyclable Waste",
    th: "ขยะรีไซเคิล",
    emoji: "♻️",
    className: "bg-bin-yellow text-bin-yellow-foreground",
  },
  general: {
    en: "General Waste",
    th: "ขยะทั่วไป",
    emoji: "🗑️",
    className: "bg-bin-gray text-bin-gray-foreground",
  },
  food: {
    en: "Food Waste",
    th: "ขยะอินทรีย์",
    emoji: "🍎",
    className: "bg-bin-brown text-bin-brown-foreground",
  },
  hazardous: {
    en: "Hazardous Waste",
    th: "ขยะอันตราย",
    emoji: "⚠️",
    className: "bg-bin-red text-bin-red-foreground",
  },
} as const;

export type BinKey = keyof typeof BINS;

export function binChip(bin: BinKey, t: (en: string, th: string) => string) {
  const info = BINS[bin];
  return { label: t(info.en, info.th), className: info.className, emoji: info.emoji };
}

export type Product = {
  id: string;
  emoji: string;
  name: Text;
  brand: Text;
  /** Part of the package -> which bin it goes to */
  parts: { part: Text; bin: BinKey }[];
  tip: Text;
  co2g: number;
  xp: number;
};
