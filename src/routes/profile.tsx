import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Bell,
  Camera,
  Eye,
  KeyRound,
  Languages,
  Leaf,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  UserRound,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AuthSheet } from "@/components/auth-sheet";
import { LanguageSwitch } from "@/components/language-switch";
import {
  AreaPanel,
  EmailPanel,
  notificationLabels,
  NotificationsPanel,
  PasswordPanel,
  PrivacyPanel,
  ProfileInfoPanel,
  ToggleRow,
} from "@/components/profile-panels";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { translate, useT } from "@/lib/i18n";
import { useSession, type Session } from "@/lib/session";
import { updateSettings, useSettings, type Settings } from "@/lib/settings";
import { levelFor, useAppState } from "@/lib/store";
import mascotIcon from "@/assets/mascot-icon.png";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Profile", "EnVaste — โปรไฟล์") },
      {
        name: "description",
        content: translate("Your recycling stats and settings.", "สถิติการรีไซเคิลและการตั้งค่าของคุณ"),
      },
      { property: "og:title", content: translate("EnVaste — Profile", "EnVaste — โปรไฟล์") },
      {
        property: "og:description",
        content: translate("Your recycling stats and settings.", "สถิติการรีไซเคิลและการตั้งค่าของคุณ"),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

function SettingRow({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: typeof Mail;
  label: string;
  value?: string;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={label} className="border-border">
      <AccordionTrigger className="gap-3 py-3.5 hover:no-underline">
        <span className="flex flex-1 items-center gap-3">
          <Icon className="h-5 w-5 shrink-0" strokeWidth={2.25} />
          <span className="text-sm font-bold">{label}</span>
        </span>
        {value && <span className="text-xs font-bold text-muted-foreground">{value}</span>}
      </AccordionTrigger>
      <AccordionContent className="px-1">{children}</AccordionContent>
    </AccordionItem>
  );
}

type DeviceKey = "locationServices" | "cameraAccess" | "tracking";

function DeviceRow({
  icon: Icon,
  setting,
  label,
  on,
  off,
  settings,
}: {
  icon: typeof Mail;
  setting: DeviceKey;
  label: string;
  on: string;
  off: string;
  settings: Settings;
}) {
  const checked = settings[setting];
  return (
    <div className="border-b border-border py-1">
      <ToggleRow
        label={
          <span className="flex items-center gap-3">
            <Icon className="h-5 w-5 shrink-0" strokeWidth={2.25} />
            {label}
          </span>
        }
        status={checked ? on : off}
        checked={checked}
        onChange={(value) => {
          updateSettings({ [setting]: value });
          toast.success(`${label}: ${value ? on : off}`);
        }}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <p className="px-1 pb-1 pt-4 text-[0.65rem] font-extrabold uppercase tracking-widest text-muted-foreground">
      {children}
    </p>
  );
}

function GuestProfile() {
  const t = useT();
  const [authOpen, setAuthOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  return (
    <AppShell hideStats>
      <section className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-8 text-center">
        <img
          src={mascotIcon}
          alt="EnVaste"
          width={1024}
          height={1024}
          className="h-28 w-28 rounded-full"
        />
        <h1 className="heading-display text-xl">
          {t("Sign in to save your progress", "เข้าสู่ระบบเพื่อบันทึกความคืบหน้า")}
        </h1>
        <p className="text-xs text-muted-foreground">
          {t(
            "Each account keeps its own progress on this device.",
            "แต่ละบัญชีเก็บความคืบหน้าแยกกันในอุปกรณ์นี้",
          )}
        </p>
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className="tap-scale w-full max-w-xs rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground"
        >
          {t("Sign in / Register", "เข้าสู่ระบบ / ลงทะเบียน")}
        </button>
        <button
          type="button"
          onClick={() => setLanguageOpen((open) => !open)}
          aria-expanded={languageOpen}
          className="text-xs font-bold text-muted-foreground underline"
        >
          {t("Change language", "เปลี่ยนภาษา")}
        </button>
        {languageOpen && <LanguageSwitch />}
      </section>
      <AuthSheet open={authOpen} onOpenChange={setAuthOpen} />
    </AppShell>
  );
}

function Profile() {
  const session = useSession();
  const t = useT();
  if (session.status === "guest") return <GuestProfile />;
  if (session.status === "loading") {
    return (
      <AppShell hideStats>
        <p role="status" className="px-4 pt-16 text-center text-sm font-bold text-muted-foreground">
          {t("Loading…", "กำลังโหลด…")}
        </p>
      </AppShell>
    );
  }
  return <AccountProfile account={session} />;
}

function AccountProfile({ account }: { account: Extract<Session, { status: "user" }> }) {
  const t = useT();
  const state = useAppState();
  const settings = useSettings();
  const { level } = levelFor(state.totalPackages);
  const lifetimeCo2g = state.totalPackages * 18;
  const name = (settings.showName && state.profileName) || t("Recycler", "นักรีไซเคิล");

  async function signOut() {
    // Local scope still signs this device out when the server cannot be reached.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) toast.error(translate("Could not sign out", "ออกจากระบบไม่สำเร็จ"));
  }

  return (
    <AppShell>
      <section className="px-4 pt-5">
        <div className="mx-auto max-w-[30rem]">
          <div className="flex items-center gap-3">
            <img
              src={mascotIcon}
              alt="EnVaste"
              width={1024}
              height={1024}
              className="h-16 w-16 rounded-full"
              loading="lazy"
            />
            <div>
              <h1 className="heading-display text-2xl">{name}</h1>
              <p className="text-sm font-bold text-muted-foreground">
                {t(
                  `Level ${level} · ${state.totalPackages} packages`,
                  `ระดับ ${level} · ${state.totalPackages} ชิ้น`,
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="card-soft px-2 py-3">
              <p className="text-lg font-extrabold">{state.totalPackages}</p>
              <p className="text-[0.6rem] font-bold text-muted-foreground">
                {t("Packages", "แพ็กเกจ")}
              </p>
            </div>
            <div className="card-soft px-2 py-3">
              <p className="flex items-center justify-center gap-1 text-lg font-extrabold">
                <Leaf className="h-4 w-4 text-primary" />~{lifetimeCo2g}
                {t("g", "ก.")}
              </p>
              <p className="text-[0.6rem] font-bold text-muted-foreground">
                {t("CO2 saved", "CO2 ที่ประหยัด")}
              </p>
            </div>
            <div className="card-soft px-2 py-3">
              <p className="flex items-center justify-center gap-1 text-lg font-extrabold">
                <Zap className="h-4 w-4 text-primary" />
                {state.streak}
              </p>
              <p className="text-[0.6rem] font-bold text-muted-foreground">
                {t("Day streak", "สะสมต่อเนื่อง")}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <SectionLabel>{t("Account settings", "ตั้งค่าบัญชี")}</SectionLabel>
            <Accordion type="single" collapsible>
              <SettingRow icon={UserRound} label={t("Profile information", "ข้อมูลโปรไฟล์")}>
                <ProfileInfoPanel />
              </SettingRow>
              <SettingRow
                icon={Mail}
                label={t("Email", "อีเมล")}
                value={
                  account.emailConfirmed ? t("Verified", "ยืนยันแล้ว") : t("Not verified", "ยังไม่ยืนยัน")
                }
              >
                <EmailPanel email={account.email} />
              </SettingRow>
              <SettingRow icon={KeyRound} label={t("Change password", "เปลี่ยนรหัสผ่าน")}>
                <PasswordPanel email={account.email} />
              </SettingRow>
              <SettingRow icon={MapPin} label={t("Local area", "พื้นที่ของคุณ")} value={settings.area}>
                <AreaPanel />
              </SettingRow>
              <SettingRow
                icon={Bell}
                label={t("Notifications", "การแจ้งเตือน")}
                value={notificationLabels(t)[settings.notifications]}
              >
                <NotificationsPanel emailConfirmed={account.emailConfirmed} />
              </SettingRow>
              <SettingRow icon={ShieldCheck} label={t("Privacy Controls", "การควบคุมความเป็นส่วนตัว")}>
                <PrivacyPanel />
              </SettingRow>
            </Accordion>

            <SectionLabel>{t("Settings", "การตั้งค่า")}</SectionLabel>
            <div className="flex items-center justify-between gap-3 border-b border-border py-3">
              <span className="flex items-center gap-3 text-sm font-bold">
                <Languages className="h-5 w-5 shrink-0" strokeWidth={2.25} />
                {t("Language", "ภาษา")}
              </span>
              <LanguageSwitch />
            </div>

            <SectionLabel>{t("Device settings", "ตั้งค่าอุปกรณ์")}</SectionLabel>
            <DeviceRow
              icon={MapPin}
              setting="locationServices"
              label={t("Location services", "บริการตำแหน่ง")}
              on={t("On", "เปิด")}
              off={t("Off", "ปิด")}
              settings={settings}
            />
            <DeviceRow
              icon={Camera}
              setting="cameraAccess"
              label={t("Camera access", "การเข้าถึงกล้อง")}
              on={t("Allowed", "อนุญาต")}
              off={t("Off", "ปิด")}
              settings={settings}
            />
            <DeviceRow
              icon={Eye}
              setting="tracking"
              label={t("Allow tracking", "อนุญาตการติดตาม")}
              on={t("Allowed", "อนุญาต")}
              off={t("Denied", "ปฏิเสธ")}
              settings={settings}
            />
            <p className="pt-2 text-xs text-muted-foreground">
              {t(
                "These are in-app preferences. They don't change your browser's permissions.",
                "เป็นการตั้งค่าภายในแอป ไม่ได้เปลี่ยนสิทธิ์ของเบราว์เซอร์",
              )}
            </p>

            <SectionLabel>{t("Support", "ช่วยเหลือ")}</SectionLabel>
            <Accordion type="single" collapsible>
              <SettingRow icon={MessageCircle} label={t("Help", "ช่วยเหลือ")}>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Your account is used to sign in. Progress and settings stay in this browser and are not synced to other devices. Clearing site data removes them.",
                    "บัญชีใช้สำหรับเข้าสู่ระบบ ความคืบหน้าและการตั้งค่าเก็บในเบราว์เซอร์นี้เท่านั้น ไม่ซิงก์ไปอุปกรณ์อื่น และจะหายไปหากล้างข้อมูลเว็บไซต์",
                  )}
                </p>
              </SettingRow>
            </Accordion>

            <button
              type="button"
              onClick={signOut}
              className="tap-scale mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-border py-3 text-sm font-extrabold"
            >
              <LogOut className="h-4 w-4" /> {t("Sign out", "ออกจากระบบ")}
            </button>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
