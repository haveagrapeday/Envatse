import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { translate, useT } from "@/lib/i18n";
import { updateSettings, useSettings, type NotificationMode } from "@/lib/settings";
import { setProfileName, useAppState } from "@/lib/store";

const PRIMARY =
  "rounded-full bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground disabled:opacity-40";
const SECONDARY = "rounded-full border border-border px-4 py-2 text-xs font-extrabold";

type Translate = (en: string, th: string) => string;

export const notificationLabels = (t: Translate): Record<NotificationMode, string> => ({
  email: t("Email", "อีเมล"),
  inApp: t("In-app", "ในแอป"),
  off: t("Off", "ปิด"),
});

const onOff = (value: boolean, t: Translate) => (value ? t("On", "เปิด") : t("Off", "ปิด"));

type Change = { label: string; from: string; to: string };

function changed(label: string, from: string, to: string): Change[] {
  return from === to ? [] : [{ label, from: from || "—", to: to || "—" }];
}

/** Edit, then review old → new, then save. */
function ReviewForm({
  changes,
  error,
  onSave,
  onDiscard,
  children,
}: {
  changes: Change[];
  error?: string | null;
  onSave: () => void;
  onDiscard: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const [reviewing, setReviewing] = useState(false);
  const open = reviewing && changes.length > 0;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (changes.length === 0 || error) return;
    if (!open) {
      setReviewing(true);
      return;
    }
    setReviewing(false);
    onSave();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <fieldset disabled={open} className="space-y-3 disabled:opacity-60">
        {children}
      </fieldset>

      {error && changes.length > 0 && (
        <p role="alert" className="text-xs font-bold text-destructive">
          {error}
        </p>
      )}

      {open && (
        <div className="rounded-2xl border border-border p-3">
          <p className="text-xs font-extrabold">{t("Review changes", "ตรวจสอบการเปลี่ยนแปลง")}</p>
          <dl className="mt-2 space-y-2 text-xs">
            {changes.map((change) => (
              <div key={change.label}>
                <dt className="font-bold text-muted-foreground">{change.label}</dt>
                <dd className="break-words">
                  <del className="text-destructive">{change.from}</del>
                  {" → "}
                  <ins className="font-bold text-primary no-underline">{change.to}</ins>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={changes.length === 0 || Boolean(error)} className={PRIMARY}>
          {open ? t("Save", "บันทึก") : t("Review changes", "ตรวจสอบ")}
        </button>
        {open ? (
          <button type="button" onClick={() => setReviewing(false)} className={SECONDARY}>
            {t("Keep editing", "แก้ไขต่อ")}
          </button>
        ) : (
          changes.length > 0 && (
            <button type="button" onClick={onDiscard} className={SECONDARY}>
              {t("Discard", "ยกเลิก")}
            </button>
          )
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-bold">{label}</span>
      <Input
        type={type}
        value={value}
        autoComplete={autoComplete}
        maxLength={120}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function ToggleRow({
  label,
  status,
  checked,
  onChange,
}: {
  label: ReactNode;
  status: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="block text-xs text-muted-foreground">{status}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

const saved = () => toast.success(translate("Saved on this device", "บันทึกในอุปกรณ์นี้แล้ว"));

export function ProfileInfoPanel() {
  const { profileName } = useAppState();
  const { phone } = useSettings();
  const t = useT();
  const [draft, setDraft] = useState({ name: profileName, phone });
  const next = { name: draft.name.trim(), phone: draft.phone.trim() };
  const phoneError =
    next.phone && !/^\+?[\d\s()-]{6,20}$/.test(next.phone)
      ? t("Enter a valid phone number", "กรอกเบอร์โทรให้ถูกต้อง")
      : null;

  return (
    <ReviewForm
      changes={[
        ...changed(t("Display name", "ชื่อที่แสดง"), profileName, next.name),
        ...changed(t("Phone", "เบอร์โทร"), phone, next.phone),
      ]}
      error={phoneError}
      onDiscard={() => setDraft({ name: profileName, phone })}
      onSave={() => {
        setProfileName(next.name);
        updateSettings({ phone: next.phone });
        setDraft(next);
        saved();
      }}
    >
      <Field
        label={t("Display name", "ชื่อที่แสดง")}
        value={draft.name}
        autoComplete="name"
        onChange={(name) => setDraft({ ...draft, name })}
      />
      <Field
        label={t("Phone (optional)", "เบอร์โทร (ไม่บังคับ)")}
        type="tel"
        value={draft.phone}
        autoComplete="tel"
        onChange={(value) => setDraft({ ...draft, phone: value })}
      />
    </ReviewForm>
  );
}

export function EmailPanel({ email }: { email: string }) {
  const t = useT();
  return (
    <div className="space-y-1">
      <p className="break-all text-sm font-bold">{email}</p>
      <Note>{t("This is the email you sign in with.", "อีเมลที่คุณใช้เข้าสู่ระบบ")}</Note>
    </div>
  );
}

const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

export function PasswordPanel({ email }: { email: string }) {
  const t = useT();
  // Held in component state only; nothing here is ever persisted.
  const [draft, setDraft] = useState(EMPTY_PASSWORDS);
  const dirty = Object.values(draft).some(Boolean);
  const error = !draft.current
    ? t("Enter your current password", "กรอกรหัสผ่านปัจจุบัน")
    : draft.next.length < 8
      ? t("New password needs at least 8 characters", "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว")
      : draft.next === draft.current
        ? t("New password must be different", "รหัสผ่านใหม่ต้องไม่ซ้ำเดิม")
        : draft.next !== draft.confirm
          ? t("Passwords don't match", "รหัสผ่านไม่ตรงกัน")
          : null;

  async function change(current: string, next: string) {
    try {
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) {
        toast.error(translate("Current password is incorrect", "รหัสผ่านปัจจุบันไม่ถูกต้อง"));
        return;
      }
      const { error: failure } = await supabase.auth.updateUser({ password: next });
      if (failure) throw failure;
      toast.success(translate("Password changed", "เปลี่ยนรหัสผ่านแล้ว"));
    } catch {
      toast.error(translate("Password was not changed", "เปลี่ยนรหัสผ่านไม่สำเร็จ"));
    }
  }

  return (
    <ReviewForm
      changes={
        dirty
          ? [
              {
                label: t("Password", "รหัสผ่าน"),
                from: "••••••••",
                to: `•••••••• (${t("new", "ใหม่")})`,
              },
            ]
          : []
      }
      error={error}
      onDiscard={() => setDraft(EMPTY_PASSWORDS)}
      onSave={() => {
        setDraft(EMPTY_PASSWORDS);
        void change(draft.current, draft.next);
      }}
    >
      <Field
        label={t("Current password", "รหัสผ่านปัจจุบัน")}
        type="password"
        value={draft.current}
        autoComplete="current-password"
        onChange={(current) => setDraft({ ...draft, current })}
      />
      <Field
        label={t("New password", "รหัสผ่านใหม่")}
        type="password"
        value={draft.next}
        autoComplete="new-password"
        onChange={(value) => setDraft({ ...draft, next: value })}
      />
      <Field
        label={t("Confirm new password", "ยืนยันรหัสผ่านใหม่")}
        type="password"
        value={draft.confirm}
        autoComplete="new-password"
        onChange={(confirm) => setDraft({ ...draft, confirm })}
      />
    </ReviewForm>
  );
}

export function AreaPanel() {
  const { area } = useSettings();
  const t = useT();
  const [draft, setDraft] = useState(area);

  return (
    <ReviewForm
      changes={changed(t("Local area", "พื้นที่ของคุณ"), area, draft.trim())}
      onDiscard={() => setDraft(area)}
      onSave={() => {
        updateSettings({ area: draft.trim() });
        setDraft(draft.trim());
        saved();
      }}
    >
      <Field label={t("District or city", "เขตหรือเมือง")} value={draft} onChange={setDraft} />
      <Note>{t("Sorting advice is not area-specific yet.", "คำแนะนำการแยกขยะยังไม่แยกตามพื้นที่")}</Note>
    </ReviewForm>
  );
}

export function NotificationsPanel({ emailConfirmed }: { emailConfirmed: boolean }) {
  const { notifications } = useSettings();
  const t = useT();
  const labels = notificationLabels(t);
  const [draft, setDraft] = useState(notifications);

  return (
    <ReviewForm
      changes={changed(t("Notifications", "การแจ้งเตือน"), labels[notifications], labels[draft])}
      onDiscard={() => setDraft(notifications)}
      onSave={() => {
        updateSettings({ notifications: draft });
        saved();
      }}
    >
      <legend className="sr-only">{t("Notification mode", "รูปแบบการแจ้งเตือน")}</legend>
      {(Object.keys(labels) as NotificationMode[]).map((mode) => (
        <label key={mode} className="flex items-center gap-2 text-sm font-bold">
          <input
            type="radio"
            name="notifications"
            className="accent-primary"
            checked={draft === mode}
            onChange={() => setDraft(mode)}
          />
          {labels[mode]}
        </label>
      ))}
      {draft === "email" && !emailConfirmed && (
        <Note>{t("Verify your email to use email alerts.", "ยืนยันอีเมลเพื่อรับการแจ้งเตือนทางอีเมล")}</Note>
      )}
      <Note>{t("Nothing is sent yet.", "ยังไม่มีการส่งการแจ้งเตือน")}</Note>
    </ReviewForm>
  );
}

export function PrivacyPanel() {
  const { showName, shareStats, personalisedTips } = useSettings();
  const t = useT();
  const current = { showName, shareStats, personalisedTips };
  const [draft, setDraft] = useState(current);
  const labels = {
    showName: t("Show my name on this page", "แสดงชื่อของฉันในหน้านี้"),
    shareStats: t("Share anonymous recycling stats", "แชร์สถิติแบบไม่ระบุตัวตน"),
    personalisedTips: t("Personalised tips", "คำแนะนำเฉพาะคุณ"),
  };
  const keys = Object.keys(labels) as (keyof typeof labels)[];

  return (
    <ReviewForm
      changes={keys.flatMap((key) =>
        changed(labels[key], onOff(current[key], t), onOff(draft[key], t)),
      )}
      onDiscard={() => setDraft(current)}
      onSave={() => {
        updateSettings(draft);
        saved();
      }}
    >
      {keys.map((key) => (
        <ToggleRow
          key={key}
          label={labels[key]}
          status={onOff(draft[key], t)}
          checked={draft[key]}
          onChange={(value) => setDraft({ ...draft, [key]: value })}
        />
      ))}
      <Note>
        {t(
          "Stats sharing and tips are saved preferences only; nothing is sent.",
          "การแชร์สถิติและคำแนะนำเป็นเพียงการตั้งค่า ยังไม่มีการส่งข้อมูล",
        )}
      </Note>
    </ReviewForm>
  );
}
