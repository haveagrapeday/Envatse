import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { bi } from "@/lib/i18n";
import { updateSettings, useSettings, type NotificationMode } from "@/lib/settings";
import { setProfileName, useAppState } from "@/lib/store";

const PRIMARY =
  "rounded-full bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground disabled:opacity-40";
const SECONDARY = "rounded-full border border-border px-4 py-2 text-xs font-extrabold";

export const NOTIFICATION_LABELS: Record<NotificationMode, string> = {
  email: bi("Email", "อีเมล"),
  inApp: bi("In-app", "ในแอป"),
  off: bi("Off", "ปิด"),
};

const onOff = (value: boolean) => (value ? bi("On", "เปิด") : bi("Off", "ปิด"));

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
          <p className="text-xs font-extrabold">{bi("Review changes", "ตรวจสอบการเปลี่ยนแปลง")}</p>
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
          {open ? bi("Save", "บันทึก") : bi("Review changes", "ตรวจสอบ")}
        </button>
        {open ? (
          <button type="button" onClick={() => setReviewing(false)} className={SECONDARY}>
            {bi("Keep editing", "แก้ไขต่อ")}
          </button>
        ) : (
          changes.length > 0 && (
            <button type="button" onClick={onDiscard} className={SECONDARY}>
              {bi("Discard", "ยกเลิก")}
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

const saved = () => toast.success(bi("Saved on this device", "บันทึกในอุปกรณ์นี้แล้ว"));

export function ProfileInfoPanel() {
  const { profileName } = useAppState();
  const { phone } = useSettings();
  const [draft, setDraft] = useState({ name: profileName, phone });
  const next = { name: draft.name.trim(), phone: draft.phone.trim() };
  const phoneError =
    next.phone && !/^\+?[\d\s()-]{6,20}$/.test(next.phone)
      ? bi("Enter a valid phone number", "กรอกเบอร์โทรให้ถูกต้อง")
      : null;

  return (
    <ReviewForm
      changes={[
        ...changed(bi("Display name", "ชื่อที่แสดง"), profileName, next.name),
        ...changed(bi("Phone", "เบอร์โทร"), phone, next.phone),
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
        label={bi("Display name", "ชื่อที่แสดง")}
        value={draft.name}
        autoComplete="name"
        onChange={(name) => setDraft({ ...draft, name })}
      />
      <Field
        label={bi("Phone (optional)", "เบอร์โทร (ไม่บังคับ)")}
        type="tel"
        value={draft.phone}
        autoComplete="tel"
        onChange={(value) => setDraft({ ...draft, phone: value })}
      />
    </ReviewForm>
  );
}

export function EmailPanel() {
  const { email, emailVerified } = useSettings();
  const [draft, setDraft] = useState(email);
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const next = draft.trim();
  const emailError =
    next && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)
      ? bi("Enter a valid email address", "กรอกอีเมลให้ถูกต้อง")
      : null;

  function sendCode() {
    setSentCode(String(Math.floor(100000 + Math.random() * 900000)));
    setCode("");
    toast.info(bi("Demo code created. No email was sent.", "สร้างรหัสสาธิตแล้ว ไม่มีการส่งอีเมล"));
  }

  function verify(event: FormEvent) {
    event.preventDefault();
    if (code.trim() !== sentCode) {
      toast.error(bi("That code doesn't match", "รหัสไม่ถูกต้อง"));
      return;
    }
    updateSettings({ emailVerified: true });
    setSentCode(null);
    toast.success(bi("Email verified (demo)", "ยืนยันอีเมลแล้ว (สาธิต)"));
  }

  return (
    <div className="space-y-4">
      <ReviewForm
        changes={changed(bi("Email", "อีเมล"), email, next)}
        error={emailError}
        onDiscard={() => setDraft(email)}
        onSave={() => {
          // A new address has to be verified again.
          updateSettings({ email: next, emailVerified: false });
          setDraft(next);
          setSentCode(null);
          saved();
        }}
      >
        <Field
          label={bi("Email address", "ที่อยู่อีเมล")}
          type="email"
          value={draft}
          autoComplete="email"
          onChange={setDraft}
        />
      </ReviewForm>

      {email && (
        <div className="space-y-2" role="status">
          <p className="text-xs font-bold">
            {email} · {emailVerified ? bi("Verified", "ยืนยันแล้ว") : bi("Not verified", "ยังไม่ยืนยัน")}
          </p>
          {!emailVerified && (
            <>
              <button type="button" onClick={sendCode} className={SECONDARY}>
                {sentCode ? bi("New code", "ขอรหัสใหม่") : bi("Send verification code", "ส่งรหัสยืนยัน")}
              </button>
              {sentCode && (
                <form onSubmit={verify} className="space-y-2">
                  <Note>
                    {bi(
                      `Demo mode: no email is sent. Your code is ${sentCode}.`,
                      `โหมดสาธิต: ไม่มีการส่งอีเมล รหัสของคุณคือ ${sentCode}`,
                    )}
                  </Note>
                  <Field
                    label={bi("6-digit code", "รหัส 6 หลัก")}
                    value={code}
                    autoComplete="one-time-code"
                    onChange={setCode}
                  />
                  <button type="submit" disabled={!code.trim()} className={PRIMARY}>
                    {bi("Verify", "ยืนยัน")}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

export function PasswordPanel() {
  // Held in component state only; nothing here is ever persisted.
  const [draft, setDraft] = useState(EMPTY_PASSWORDS);
  const dirty = Object.values(draft).some(Boolean);
  const error = !draft.current
    ? bi("Enter your current password", "กรอกรหัสผ่านปัจจุบัน")
    : draft.next.length < 8
      ? bi("New password needs at least 8 characters", "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว")
      : draft.next === draft.current
        ? bi("New password must be different", "รหัสผ่านใหม่ต้องไม่ซ้ำเดิม")
        : draft.next !== draft.confirm
          ? bi("Passwords don't match", "รหัสผ่านไม่ตรงกัน")
          : null;

  return (
    <ReviewForm
      changes={
        dirty ? [{ label: bi("Password", "รหัสผ่าน"), from: "••••••••", to: "•••••••• (new)" }] : []
      }
      error={error}
      onDiscard={() => setDraft(EMPTY_PASSWORDS)}
      onSave={() => {
        setDraft(EMPTY_PASSWORDS);
        toast.info(
          bi(
            "Checks passed. Password not changed: there is no account system yet.",
            "ตรวจสอบผ่าน แต่ยังไม่เปลี่ยนรหัสผ่าน เพราะยังไม่มีระบบบัญชี",
          ),
        );
      }}
    >
      <Note>
        {bi(
          "Demo only: nothing you type here is stored or sent. Don't use a real password.",
          "สาธิตเท่านั้น: ไม่มีการเก็บหรือส่งข้อมูล อย่าใช้รหัสผ่านจริง",
        )}
      </Note>
      <Field
        label={bi("Current password", "รหัสผ่านปัจจุบัน")}
        type="password"
        value={draft.current}
        autoComplete="off"
        onChange={(current) => setDraft({ ...draft, current })}
      />
      <Field
        label={bi("New password", "รหัสผ่านใหม่")}
        type="password"
        value={draft.next}
        autoComplete="new-password"
        onChange={(value) => setDraft({ ...draft, next: value })}
      />
      <Field
        label={bi("Confirm new password", "ยืนยันรหัสผ่านใหม่")}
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
  const [draft, setDraft] = useState(area);

  return (
    <ReviewForm
      changes={changed(bi("Local area", "พื้นที่ของคุณ"), area, draft.trim())}
      onDiscard={() => setDraft(area)}
      onSave={() => {
        updateSettings({ area: draft.trim() });
        setDraft(draft.trim());
        saved();
      }}
    >
      <Field label={bi("District or city", "เขตหรือเมือง")} value={draft} onChange={setDraft} />
      <Note>{bi("Sorting advice is not area-specific yet.", "คำแนะนำการแยกขยะยังไม่แยกตามพื้นที่")}</Note>
    </ReviewForm>
  );
}

export function NotificationsPanel() {
  const { notifications, email, emailVerified } = useSettings();
  const [draft, setDraft] = useState(notifications);

  return (
    <ReviewForm
      changes={changed(
        bi("Notifications", "การแจ้งเตือน"),
        NOTIFICATION_LABELS[notifications],
        NOTIFICATION_LABELS[draft],
      )}
      onDiscard={() => setDraft(notifications)}
      onSave={() => {
        updateSettings({ notifications: draft });
        saved();
      }}
    >
      <legend className="sr-only">{bi("Notification mode", "รูปแบบการแจ้งเตือน")}</legend>
      {(Object.keys(NOTIFICATION_LABELS) as NotificationMode[]).map((mode) => (
        <label key={mode} className="flex items-center gap-2 text-sm font-bold">
          <input
            type="radio"
            name="notifications"
            className="accent-primary"
            checked={draft === mode}
            onChange={() => setDraft(mode)}
          />
          {NOTIFICATION_LABELS[mode]}
        </label>
      ))}
      {draft === "email" && !(email && emailVerified) && (
        <Note>
          {bi("Verify your email to use email alerts.", "ยืนยันอีเมลเพื่อรับการแจ้งเตือนทางอีเมล")}
        </Note>
      )}
      <Note>{bi("Nothing is sent yet.", "ยังไม่มีการส่งการแจ้งเตือน")}</Note>
    </ReviewForm>
  );
}

export function PrivacyPanel() {
  const { showName, shareStats, personalisedTips } = useSettings();
  const current = { showName, shareStats, personalisedTips };
  const [draft, setDraft] = useState(current);
  const labels = {
    showName: bi("Show my name on this page", "แสดงชื่อของฉันในหน้านี้"),
    shareStats: bi("Share anonymous recycling stats", "แชร์สถิติแบบไม่ระบุตัวตน"),
    personalisedTips: bi("Personalised tips", "คำแนะนำเฉพาะคุณ"),
  };
  const keys = Object.keys(labels) as (keyof typeof labels)[];

  return (
    <ReviewForm
      changes={keys.flatMap((key) => changed(labels[key], onOff(current[key]), onOff(draft[key])))}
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
          status={onOff(draft[key])}
          checked={draft[key]}
          onChange={(value) => setDraft({ ...draft, [key]: value })}
        />
      ))}
      <Note>
        {bi(
          "Stats sharing and tips are saved preferences only; nothing is sent.",
          "การแชร์สถิติและคำแนะนำเป็นเพียงการตั้งค่า ยังไม่มีการส่งข้อมูล",
        )}
      </Note>
    </ReviewForm>
  );
}
