import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { MapPin, Trophy, UserRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { formatDate } from "@/lib/format";
import { translate, useLang, useT } from "@/lib/i18n";
import { inviteFriend, setRecyclingLocation, useAppState } from "@/lib/store";
import { toast } from "sonner";
import journeyHero from "@/assets/journey-hero.png";

export const Route = createFileRoute("/journey")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Challenges", "EnVaste — ภารกิจ") },
      {
        name: "description",
        content: translate(
          "Join recycling challenges and track your journey.",
          "ร่วมภารกิจรีไซเคิลและติดตามความคืบหน้า",
        ),
      },
      { property: "og:title", content: translate("EnVaste — Challenges", "EnVaste — ภารกิจ") },
      {
        property: "og:description",
        content: translate(
          "Join recycling challenges and track your journey.",
          "ร่วมภารกิจรีไซเคิลและติดตามความคืบหน้า",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Journey,
});

function ChallengeCard({
  icon: Icon,
  title,
  detail,
  done,
  total,
  action,
}: {
  icon: typeof Trophy;
  title: string;
  detail: string;
  done: number;
  total: number;
  action?: { label: string; onClick: () => void; completed: boolean };
}) {
  const t = useT();
  const complete = done >= total;
  return (
    <div className="card-soft p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-leaf">
          <Icon className="h-7 w-7 text-leaf-deep" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-extrabold leading-snug">{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full border border-foreground/70 bg-card">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-[0.65rem] font-bold text-muted-foreground">
        <span>
          {done}/{total}
        </span>
        {complete && <span className="text-primary">{t("Complete!", "สำเร็จแล้ว!")}</span>}
      </div>
      {action && !complete && (
        <button
          type="button"
          onClick={action.onClick}
          className="tap-scale mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-extrabold text-primary-foreground"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function Journey() {
  const state = useAppState();
  const t = useT();
  const lang = useLang();

  const [showHistory, setShowHistory] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [location, setLocation] = useState("");

  function handleAddLocation(event: FormEvent) {
    event.preventDefault();
    if (!location.trim()) return;
    setRecyclingLocation(location);
    setLocationOpen(false);
    toast.success(t("Location added to your map", "เพิ่มจุดรับรีไซเคิลในแผนที่แล้ว"));
  }

  function handleInvite() {
    inviteFriend();
    toast.success(
      t("Invite link copied — share it with a friend!", "คัดลอกลิงก์ชวนเพื่อนแล้ว แชร์ได้เลย!"),
    );
  }

  return (
    <AppShell>
      <section className="px-4 pt-4">
        <div className="mx-auto max-w-[30rem]">
          <div className="flex items-center justify-between">
            <h1 className="heading-display text-3xl">{t("Challenges", "ภารกิจ")}</h1>
            <button
              type="button"
              className="rounded-2xl bg-navy px-4 py-2 text-sm font-bold text-primary-foreground"
              onClick={() => setShowHistory((open) => !open)}
              aria-expanded={showHistory}
            >
              {t("History", "ประวัติ")}
            </button>
          </div>
          {showHistory &&
            (state.dropOffs.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                {t("No drop-offs yet.", "ยังไม่มีประวัติการฝากขยะ")}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {[...state.dropOffs].reverse().map((d) => (
                  <li
                    key={d.ts}
                    className="card-soft flex items-center justify-between px-4 py-3 text-sm font-bold"
                  >
                    <span>
                      {formatDate(d.ts, lang)} ·{" "}
                      {t(`Dropped off ${d.items} items`, `ฝากขยะ ${d.items} ชิ้น`)}
                    </span>
                    <span className="text-primary">+{d.xp} XP</span>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </section>

      <div className="bg-leaf-deep">
        <img
          src={journeyHero}
          alt=""
          width={1024}
          height={1024}
          className="mx-auto max-w-[30rem] object-cover object-top"
          loading="lazy"
        />
      </div>

      <section className="bg-leaf px-4 pb-10 pt-5">
        <div className="mx-auto max-w-[30rem]">
          <h2 className="text-lg font-extrabold text-muted-foreground">
            {t("Campaigns", "แคมเปญ")}
          </h2>
          <div className="mt-3">
            <ChallengeCard
              icon={Trophy}
              title={t("Scan and Recycle 25 packages", "สแกนและรีไซเคิล 25 ชิ้น")}
              detail={t(
                "Earn 500 extra XP for completing this challenge.",
                "รับ XP พิเศษ 500 เมื่อทำภารกิจสำเร็จ",
              )}
              done={Math.min(state.totalPackages, 25)}
              total={25}
            />
          </div>

          <h2 className="mt-6 text-lg font-extrabold text-muted-foreground">
            {t("Contribute", "ช่วยกันทำ")}
          </h2>
          <div className="mt-3 space-y-3">
            <ChallengeCard
              icon={MapPin}
              title={t("Add your recycle location", "เพิ่มจุดรับรีไซเคิลของคุณ")}
              detail={t(
                "Add a location where you can dispose your packages.",
                "เพิ่มสถานที่ที่คุณนำแพ็กเกจไปทิ้งได้",
              )}
              done={state.recyclingLocation ? 1 : 0}
              total={1}
              action={{
                label: t("Add location", "เพิ่มสถานที่"),
                onClick: () => setLocationOpen(true),
                completed: false,
              }}
            />
            {locationOpen && !state.recyclingLocation && (
              <form onSubmit={handleAddLocation} className="card-soft flex gap-2 p-3">
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  aria-label={t("Recycle location", "จุดรับรีไซเคิล")}
                  placeholder={t("Recycle location", "จุดรับรีไซเคิล")}
                  autoFocus
                  className="min-w-0 flex-1 rounded-2xl border border-input bg-background px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={!location.trim()}
                  className="rounded-full bg-primary px-4 text-sm font-extrabold text-primary-foreground disabled:opacity-40"
                >
                  {t("Save", "บันทึก")}
                </button>
              </form>
            )}
            <ChallengeCard
              icon={UserRound}
              title={t("Influencer", "ผู้ชักชวน")}
              detail={t(
                "Invite 1 friend to EnVaste. Earn 500 XP!",
                "ชวนเพื่อน 1 คนมาใช้ EnVaste รับ 500 XP!",
              )}
              done={state.invited ? 1 : 0}
              total={1}
              action={{
                label: t("Invite a friend", "ชวนเพื่อน"),
                onClick: handleInvite,
                completed: false,
              }}
            />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
