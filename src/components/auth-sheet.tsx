import { useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { toast } from "sonner";
import { LanguageSwitch } from "@/components/language-switch";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { translate, useT, type Text } from "@/lib/i18n";
import { markForAdoption } from "@/lib/session";

type Mode = "signIn" | "register";

/** Supabase replies in English, so map its error codes to our own wording. */
const ERRORS: Record<string, Text> = {
  invalid_credentials: { en: "Incorrect email or password", th: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" },
  email_not_confirmed: {
    en: "Confirm your email first, using the link we sent",
    th: "กรุณายืนยันอีเมลผ่านลิงก์ที่ส่งให้ก่อน",
  },
  user_already_exists: {
    en: "This email is already registered",
    th: "อีเมลนี้ลงทะเบียนไว้แล้ว",
  },
  weak_password: { en: "Choose a stronger password", th: "กรุณาใช้รหัสผ่านที่คาดเดายากกว่านี้" },
  over_email_send_rate_limit: {
    en: "Too many emails sent. Try again later",
    th: "ส่งอีเมลบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
  },
};
const UNKNOWN_ERROR: Text = {
  en: "Sign-in is not available right now. Try again later",
  th: "ยังเข้าสู่ระบบไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลัง",
};

function AuthForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // Kept in both languages so a message on screen follows the language switch.
  const [error, setError] = useState<Text | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setCheckEmail(false);
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError({ en: "Enter a valid email address", th: "กรอกอีเมลให้ถูกต้อง" });
      return;
    }
    if (mode === "register" ? password.length < 8 : !password) {
      setError(
        mode === "register"
          ? { en: "Use at least 8 characters", th: "ใช้อย่างน้อย 8 ตัวอักษร" }
          : { en: "Enter your password", th: "กรอกรหัสผ่าน" },
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        markForAdoption(address);
        const { data, error: failure } = await supabase.auth.signUp({
          email: address,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}profile`,
          },
        });
        if (failure) throw failure;
        // An address that is already registered comes back as a user with no identities.
        if (data.user?.identities?.length === 0) markForAdoption(null);
        if (!data.session) {
          setCheckEmail(true);
          setMode("signIn");
          setPassword("");
          return;
        }
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (failure) throw failure;
      }
      toast.success(translate("Signed in", "เข้าสู่ระบบแล้ว"));
      onDone();
    } catch (failure) {
      if (mode === "register") markForAdoption(null);
      const code = (failure as { code?: string } | null)?.code ?? "";
      setError(ERRORS[code] ?? UNKNOWN_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      {checkEmail && (
        <p
          role="status"
          className="rounded-2xl bg-sky-tip px-4 py-3 text-xs font-bold text-sky-tip-foreground"
        >
          {t(
            "Check your email and open the confirmation link, then sign in.",
            "ตรวจอีเมลแล้วกดลิงก์ยืนยัน จากนั้นจึงเข้าสู่ระบบ",
          )}
        </p>
      )}
      <label className="block space-y-1">
        <span className="text-xs font-bold">{t("Email", "อีเมล")}</span>
        <Input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-bold">{t("Password", "รหัสผ่าน")}</span>
        <Input
          type="password"
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="text-xs font-bold text-destructive">
          {t(error.en, error.th)}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="tap-scale w-full rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground disabled:opacity-40"
      >
        {mode === "register" ? t("Register", "ลงทะเบียน") : t("Sign in", "เข้าสู่ระบบ")}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "register" ? "signIn" : "register");
          setError(null);
        }}
        className="w-full text-center text-xs font-bold underline"
      >
        {mode === "register"
          ? t("I already have an account", "มีบัญชีอยู่แล้ว")
          : t("Create a new account", "สร้างบัญชีใหม่")}
      </button>
    </form>
  );
}

export function AuthSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[90dvh] w-full max-w-[30rem] overflow-y-auto rounded-t-[2rem] bg-card px-5 pb-8 pt-5">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="heading-display text-xl">
              {t("Sign in / Register", "เข้าสู่ระบบ / ลงทะเบียน")}
            </Dialog.Title>
            <Dialog.Close className="icon-btn h-9 w-9 shrink-0" aria-label={t("Close", "ปิด")}>
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <Dialog.Description className="mb-3 mt-1 text-xs text-muted-foreground">
            {t("Use your email and a password.", "ใช้อีเมลและรหัสผ่านของคุณ")}
          </Dialog.Description>
          <LanguageSwitch />
          <AuthForm onDone={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
