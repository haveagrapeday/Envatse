import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronRight, Leaf, MapPin, Trophy, UserRound, Zap } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { translate, useT } from "@/lib/i18n";
import { PRODUCTS, productById } from "@/lib/products";
import { dropOff, levelFor, useAppState } from "@/lib/store";
import mascotIcon from "@/assets/mascot-icon.png";
import journeyHero from "@/assets/journey-hero.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Home", "EnVaste — หน้าแรก") },
      {
        name: "description",
        content: translate(
          "Scan packages, sort your waste and earn rewards with EnVaste.",
          "สแกนแพ็กเกจ แยกขยะ และรับรางวัลไปด้วยกัน",
        ),
      },
      { property: "og:title", content: translate("EnVaste — Home", "EnVaste — หน้าแรก") },
      {
        property: "og:description",
        content: translate(
          "Scan packages, sort your waste and earn rewards with EnVaste.",
          "สแกนแพ็กเกจ แยกขยะ และรับรางวัลไปด้วยกัน",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Challenge = {
  icon: typeof Trophy;
  title: { en: string; th: string };
  detail: { en: string; th: string };
  done: number;
  total: number;
};

function ChallengesRow({ state }: { state: ReturnType<typeof useAppState> }) {
  const t = useT();
  const challenges: Challenge[] = [
    {
      icon: Trophy,
      title: { en: "Scan and Recycle 25 packages", th: "สแกนและรีไซเคิล 25 ชิ้น" },
      detail: {
        en: "Earn 500 extra XP for completing this challenge.",
        th: "รับ XP พิเศษ 500 เมื่อทำภารกิจสำเร็จ",
      },
      done: Math.min(state.totalPackages, 25),
      total: 25,
    },
    {
      icon: MapPin,
      title: { en: "Add your recycle location", th: "เพิ่มจุดรับรีไซเคิลของคุณ" },
      detail: {
        en: "Add a location where you can dispose your packages.",
        th: "เพิ่มสถานที่ที่คุณนำแพ็กเกจไปทิ้งได้",
      },
      done: state.recyclingLocation ? 1 : 0,
      total: 1,
    },
    {
      icon: UserRound,
      title: { en: "Influencer", th: "ผู้ชักชวน" },
      detail: {
        en: "Invite 1 friend to EnVaste. Earn 500 XP!",
        th: "ชวนเพื่อน 1 คนมาใช้ EnVaste รับ 500 XP!",
      },
      done: state.invited ? 1 : 0,
      total: 1,
    },
  ];

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
      {challenges.map((c) => (
        <Link
          key={c.title.en}
          to="/journey"
          className="card-soft tap-scale w-64 shrink-0 snap-start p-4"
        >
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-leaf">
            <c.icon className="h-6 w-6 text-leaf-deep" strokeWidth={2.25} />
          </span>
          <h3 className="text-base font-extrabold leading-snug">{t(c.title.en, c.title.th)}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t(c.detail.en, c.detail.th)}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full border border-foreground/70 bg-card">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(c.done / c.total) * 100}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[0.65rem] font-bold text-muted-foreground">
            <span>
              {c.done}/{c.total}
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Index() {
  const state = useAppState();
  const t = useT();
  const { level } = levelFor(state.totalPackages);
  const bagProducts = state.bag.slice(-3).map((i) => productById(i.productId));
  const lifetimeCo2g = state.totalPackages * 18;

  function unlock() {
    const xp = state.pendingXp;
    dropOff();
    toast.success(t(`Dropped off! +${xp} rewards unlocked`, `ฝากขยะสำเร็จ! รับรางวัล +${xp} แต้ม`));
  }

  return (
    <AppShell>
      <section className="bg-leaf-deep px-4 pb-8 pt-2">
        <div className="mx-auto max-w-[30rem]">
          <img
            src={journeyHero}
            alt={t("EnVaste mascot", "มาสคอต EnVaste")}
            width={1024}
            height={1024}
            className="mx-auto -mb-4 h-36 rounded-b-[2rem] object-cover object-bottom"
          />
          <div className="card-soft px-5 py-5 text-center">
            <h1 className="heading-display text-xl">{t("Pending rewards", "รางวัลที่รอรับ")}</h1>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-1 text-lg font-extrabold">
              <Zap className="h-5 w-5 text-primary" strokeWidth={2.75} />
              {state.pendingXp}
            </span>
            <p className="mt-2 text-xs text-muted-foreground">
              {state.bag.length > 0
                ? t("Unlocks next time you drop off your waste.", "จะปลดล็อกเมื่อคุณนำขยะไปฝากครั้งถัดไป")
                : t("Scan packages to start earning rewards.", "สแกนแพ็กเกจเพื่อเริ่มสะสมรางวัล")}
            </p>
            <button
              type="button"
              onClick={unlock}
              disabled={state.bag.length === 0}
              className="tap-scale mt-4 w-full rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground disabled:opacity-40"
            >
              {state.bag.length > 0
                ? t("Drop off & unlock", "ฝากขยะและรับรางวัล")
                : t("Scan to unlock", "สแกนเพื่อปลดล็อก")}
            </button>
          </div>
        </div>
      </section>

      <section className="-mt-5 rounded-t-[2rem] bg-leaf px-4 pb-10 pt-7">
        <div className="mx-auto max-w-[30rem]">
          <Link to="/journey" className="flex items-center justify-between">
            <h2 className="heading-display text-2xl">{t("Challenges", "ภารกิจ")}</h2>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
          <div className="mt-4">
            <ChallengesRow state={state} />
          </div>

          <Link
            to="/bag"
            className="card-soft tap-scale mt-4 flex items-center justify-between p-4"
          >
            <div>
              <h3 className="text-base font-extrabold">
                {t("Your bag", "ถุงขยะของคุณ")} ({state.bag.length})
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {state.bag.length > 0
                  ? t("Tap to review and drop off", "แตะเพื่อตรวจรายการและฝากขยะ")
                  : t("Nothing here yet — go scan!", "ยังไม่มีของ ไปสแกนกันเลย!")}
              </p>
            </div>
            <div className="flex -space-x-2">
              {(bagProducts.length ? bagProducts : [null, null, null]).map((p, i) => (
                <span
                  key={i}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-card bg-leaf text-lg"
                >
                  {p ? p.emoji : "🛍️"}
                </span>
              ))}
            </div>
          </Link>

          <Link
            to="/record"
            className="card-soft tap-scale mt-4 flex items-center justify-between p-4"
          >
            <div>
              <h3 className="text-base font-extrabold">{t("Waste record", "บันทึกขยะ")}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Log the waste you collected", "บันทึกขยะที่เก็บได้")}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>

          <div className="card-soft mt-4 p-4">
            <div className="flex items-center justify-between">
              <h3 className="heading-display text-xl">{t("Impact", "ผลกระทบ")}</h3>
              <Leaf className="h-5 w-5 text-primary" />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm font-bold">
              <span>{t("Est. CO2 avoided", "CO2 ที่ประหยัดได้")}</span>
              <span>
                ~{lifetimeCo2g} {t("g", "ก.")}
              </span>
            </div>
            <p className="mt-3 text-[0.65rem] font-bold uppercase tracking-wide text-muted-foreground">
              {t("That roughly equals to", "เท่ากับโดยประมาณกับ")}
            </p>
            <div className="mt-2 flex items-center gap-3 rounded-2xl border border-sky-tip-foreground/30 bg-sky-tip px-4 py-3">
              <span className="heading-display text-3xl">{Math.round(lifetimeCo2g / 2)}</span>
              <span className="text-sm font-semibold text-sky-tip-foreground">
                {t("Minutes of hair-drying", "นาทีของการเป่าผม")}
              </span>
            </div>
            <p className="mt-3 text-[0.65rem] text-muted-foreground">
              {t(
                `You are recycling level ${level}. Keep scanning to level up!`,
                `คุณอยู่ระดับ ${level} สแกนต่อไปเพื่อเลเวลอัพ!`,
              )}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {PRODUCTS.slice(0, 4).map((p) => (
              <span key={p.id} className="chip bg-card text-muted-foreground">
                {p.emoji} {t(p.name.en, p.name.th)}
              </span>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
