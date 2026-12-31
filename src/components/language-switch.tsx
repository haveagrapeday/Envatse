import { toast } from "sonner";
import { setLang, useLang, useT, type Lang } from "@/lib/i18n";

// Each language is named in itself, so people can find theirs from either mode.
const OPTIONS: { value: Lang; label: string }[] = [
  { value: "th", label: "ไทย" },
  { value: "en", label: "English" },
];

export function LanguageSwitch() {
  const lang = useLang();
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t("Language", "ภาษา")}
      className="inline-flex gap-1 rounded-full border border-border bg-card p-1"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.value}
          aria-pressed={lang === option.value}
          onClick={() => {
            // Toasts already on screen are in the old language.
            toast.dismiss();
            setLang(option.value);
          }}
          className={`rounded-full px-4 py-1.5 text-xs font-extrabold ${
            lang === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
