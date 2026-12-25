export function bi(en: string, th: string): string {
  return `${th} · ${en}`;
}

export const BINS = {
  recyclable: { en: "Recyclable Waste", th: "ขยะรีไซเคิล", emoji: "♻️", className: "bg-bin-yellow text-bin-yellow-foreground" },
  general: { en: "General Waste", th: "ขยะทั่วไป", emoji: "🗑️", className: "bg-bin-gray text-bin-gray-foreground" },
  food: { en: "Food Waste", th: "ขยะอินทรีย์", emoji: "🍎", className: "bg-bin-brown text-bin-brown-foreground" },
  hazardous: { en: "Hazardous Waste", th: "ขยะอันตราย", emoji: "⚠️", className: "bg-bin-red text-bin-red-foreground" },
} as const;

export type BinKey = keyof typeof BINS;

export function binChip(bin: BinKey) {
  const info = BINS[bin];
  return {
    label: `${info.en} · ${info.th}`,
    className: info.className,
    emoji: info.emoji,
  };
}

export type Product = {
  id: string;
  emoji: string;
  name: { en: string; th: string };
  brand: { en: string; th: string };
  /** Part of the package -> which bin it goes to */
  parts: { part: { en: string; th: string }; bin: BinKey }[];
  tip: { en: string; th: string };
  co2g: number;
  xp: number;
};
