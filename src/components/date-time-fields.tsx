// Native date and time inputs follow the browser's language, not the app's, so we draw our own.
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { enUS, th } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate, parseDay } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { localDateTime } from "@/lib/waste-record";

export function DateField({
  label,
  value,
  onChange,
  invalid,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  className: string;
}) {
  const lang = useLang();
  const t = useT();
  const [open, setOpen] = useState(false);
  const selected = parseDay(value);
  const shown = selected ? formatDate(selected, lang) : t("Select…", "เลือก…");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label={`${label}: ${shown}`}
        aria-invalid={invalid}
        className={`${className} flex items-center justify-between gap-2 text-left`}
      >
        <span className="truncate">{shown}</span>
        <CalendarDays className="h-4 w-4 shrink-0" />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          locale={lang === "th" ? th : enUS}
          selected={selected}
          {...(selected && { defaultMonth: selected })}
          disabled={{ after: new Date() }}
          formatters={{
            formatCaption: (month) =>
              lang === "th"
                ? `${month.toLocaleDateString("th-TH", { month: "long" })} พ.ศ. ${month.getFullYear() + 543}`
                : month.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
          }}
          onSelect={(day) => {
            if (!day) return;
            onChange(localDateTime(day).date);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

const range = (length: number) => Array.from({ length }, (_, i) => String(i).padStart(2, "0"));
const HOURS = range(24);
const MINUTES = range(60);

/** 24-hour clock in both languages. */
export function TimeField({
  value,
  onChange,
  invalid,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  className: string;
}) {
  const t = useT();
  const [hour = "", minute = ""] = value.split(":");
  return (
    <span className="flex items-center gap-1">
      <select
        aria-label={t("Hour", "ชั่วโมง")}
        aria-invalid={invalid}
        value={hour}
        onChange={(e) => onChange(e.target.value ? `${e.target.value}:${minute || "00"}` : "")}
        className={className}
      >
        <option value="">--</option>
        {HOURS.map((h) => (
          <option key={h}>{h}</option>
        ))}
      </select>
      <span aria-hidden>:</span>
      <select
        aria-label={t("Minute", "นาที")}
        aria-invalid={invalid}
        value={minute}
        onChange={(e) => onChange(e.target.value ? `${hour || "00"}:${e.target.value}` : "")}
        className={className}
      >
        <option value="">--</option>
        {MINUTES.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    </span>
  );
}
