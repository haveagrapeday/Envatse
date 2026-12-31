import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, ClipboardList, House, Recycle, Trophy, UserRound, Zap } from "lucide-react";
import { useT } from "@/lib/i18n";
import { levelFor, useAppState } from "@/lib/store";

const TABS = [
  { to: "/", th: "หน้าแรก", en: "Home", icon: House },
  { to: "/journey", th: "ภารกิจ", en: "Journey", icon: Trophy },
  { to: "/scan", th: "สแกนขยะ", en: "Scan & Sort", icon: Recycle },
  { to: "/record", th: "บันทึก", en: "Record", icon: ClipboardList },
  { to: "/profile", th: "โปรไฟล์", en: "Profile", icon: UserRound },
] as const;

export function TopStatsBar() {
  const state = useAppState();
  const t = useT();
  const { level, progress } = levelFor(state.totalPackages);

  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 pb-2 pt-3 backdrop-blur">
      <div className="mx-auto flex max-w-[30rem] items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-leaf text-sm font-extrabold text-leaf-deep">
            {level}
          </span>
          <div className="h-2.5 w-20 overflow-hidden rounded-full bg-leaf-light">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-4 text-foreground">
          <span className="flex items-center gap-1 text-sm font-bold">
            <span aria-hidden>🔥</span>
            {state.streak}
          </span>
          <span className="flex items-center gap-1 text-sm font-bold text-primary">
            <Zap className="h-4 w-4" strokeWidth={2.75} />
            {state.pendingXp}
          </span>
          <Link to="/profile" aria-label={t("Notifications", "การแจ้งเตือน")} className="tap-scale">
            <Bell className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function BottomNav() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="sticky bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-[30rem] items-stretch justify-between px-2 py-1.5">
        {TABS.map(({ to, th, en, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-center text-[0.7rem] font-bold leading-tight transition-colors ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.75 : 2} />
              <span>{t(en, th)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppShell({
  children,
  hideStats = false,
}: {
  children: ReactNode;
  hideStats?: boolean;
}) {
  return (
    <div className="app-frame flex min-h-dvh flex-col">
      {!hideStats && <TopStatsBar />}
      <main className="flex-1">{children}</main>
      <BottomNav />
    </div>
  );
}
