import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Bell,
  Camera,
  Eye,
  KeyRound,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  UserRound,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  AreaPanel,
  EmailPanel,
  NOTIFICATION_LABELS,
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
import { bi } from "@/lib/i18n";
import { updateSettings, useSettings, type Settings } from "@/lib/settings";
import { levelFor, useAppState } from "@/lib/store";
import mascotIcon from "@/assets/mascot-icon.png";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "EnVaste — Profile · โปรไฟล์" },
      {
        name: "description",
        content: "Your recycling stats and settings. สถิติการรีไซเคิลและการตั้งค่าของคุณ",
      },
      { property: "og:title", content: "EnVaste — Profile · โปรไฟล์" },
      { property: "og:description", content: "Your recycling stats and settings. สถิติและการตั้งค่า" },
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

function Profile() {
  const state = useAppState();
  const settings = useSettings();
  const { level } = levelFor(state.totalPackages);
  const lifetimeCo2g = state.totalPackages * 18;
  const name = (settings.showName && state.profileName) || bi("Recycler", "นักรีไซเคิล");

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
                {bi(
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
                {bi("Packages", "แพ็กเกจ")}
              </p>
            </div>
            <div className="card-soft px-2 py-3">
              <p className="flex items-center justify-center gap-1 text-lg font-extrabold">
                <Leaf className="h-4 w-4 text-primary" />~{lifetimeCo2g}g
              </p>
              <p className="text-[0.6rem] font-bold text-muted-foreground">
                {bi("CO2 saved", "CO2 ที่ประหยัด")}
              </p>
            </div>
            <div className="card-soft px-2 py-3">
              <p className="flex items-center justify-center gap-1 text-lg font-extrabold">
                <Zap className="h-4 w-4 text-primary" />
                {state.streak}
              </p>
              <p className="text-[0.6rem] font-bold text-muted-foreground">
                {bi("Day streak", "สะสมต่อเนื่อง")}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <SectionLabel>{bi("Account settings", "ตั้งค่าบัญชี")}</SectionLabel>
            <Accordion type="single" collapsible>
              <SettingRow icon={UserRound} label={bi("Profile information", "ข้อมูลโปรไฟล์")}>
                <ProfileInfoPanel />
              </SettingRow>
              <SettingRow
                icon={Mail}
                label={bi("Email", "อีเมล")}
                value={
                  settings.emailVerified
                    ? bi("Verified", "ยืนยันแล้ว")
                    : bi("Not verified", "ยังไม่ยืนยัน")
                }
              >
                <EmailPanel />
              </SettingRow>
              <SettingRow icon={KeyRound} label={bi("Change password", "เปลี่ยนรหัสผ่าน")}>
                <PasswordPanel />
              </SettingRow>
              <SettingRow icon={MapPin} label={bi("Local area", "พื้นที่ของคุณ")} value={settings.area}>
                <AreaPanel />
              </SettingRow>
              <SettingRow
                icon={Bell}
                label={bi("Notifications", "การแจ้งเตือน")}
                value={NOTIFICATION_LABELS[settings.notifications]}
              >
                <NotificationsPanel />
              </SettingRow>
              <SettingRow icon={ShieldCheck} label={bi("Privacy Controls", "การควบคุมความเป็นส่วนตัว")}>
                <PrivacyPanel />
              </SettingRow>
            </Accordion>

            <SectionLabel>{bi("Device settings", "ตั้งค่าอุปกรณ์")}</SectionLabel>
            <DeviceRow
              icon={MapPin}
              setting="locationServices"
              label={bi("Location services", "บริการตำแหน่ง")}
              on={bi("On", "เปิด")}
              off={bi("Off", "ปิด")}
              settings={settings}
            />
            <DeviceRow
              icon={Camera}
              setting="cameraAccess"
              label={bi("Camera access", "การเข้าถึงกล้อง")}
              on={bi("Allowed", "อนุญาต")}
              off={bi("Off", "ปิด")}
              settings={settings}
            />
            <DeviceRow
              icon={Eye}
              setting="tracking"
              label={bi("Allow tracking", "อนุญาตการติดตาม")}
              on={bi("Allowed", "อนุญาต")}
              off={bi("Denied", "ปฏิเสธ")}
              settings={settings}
            />
            <p className="pt-2 text-xs text-muted-foreground">
              {bi(
                "These are in-app preferences. They don't change your browser's permissions.",
                "เป็นการตั้งค่าภายในแอป ไม่ได้เปลี่ยนสิทธิ์ของเบราว์เซอร์",
              )}
            </p>

            <SectionLabel>{bi("Support", "ช่วยเหลือ")}</SectionLabel>
            <Accordion type="single" collapsible>
              <SettingRow icon={MessageCircle} label={bi("Help", "ช่วยเหลือ")}>
                <p className="text-xs text-muted-foreground">
                  {bi(
                    "Your settings and recycling history are stored only in this browser. Clearing site data removes them.",
                    "การตั้งค่าและประวัติถูกเก็บในเบราว์เซอร์นี้เท่านั้น หากล้างข้อมูลเว็บไซต์ ข้อมูลจะหายไป",
                  )}
                </p>
              </SettingRow>
            </Accordion>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
