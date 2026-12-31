import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Leaf, Recycle, Zap } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { formatDate } from "@/lib/format";
import { binChip, translate, useLang, useT } from "@/lib/i18n";
import { productById } from "@/lib/products";
import { dropOff, useAppState, type BagItem } from "@/lib/store";

export const Route = createFileRoute("/bag")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Your Bag", "EnVaste — ถุงขยะ") },
      {
        name: "description",
        content: translate(
          "Review the packages you scanned and drop them off.",
          "ตรวจรายการแพ็กเกจที่สแกนและนำไปฝาก",
        ),
      },
      { property: "og:title", content: translate("EnVaste — Your Bag", "EnVaste — ถุงขยะ") },
      {
        property: "og:description",
        content: translate(
          "Review the packages you scanned and drop them off.",
          "ตรวจรายการแพ็กเกจที่สแกนและนำไปฝาก",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Bag,
});

function groupByDay(items: BagItem[]): BagItem[][] {
  const groups = new Map<string, BagItem[]>();
  for (const item of items) {
    const key = new Date(item.ts).toDateString();
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return [...groups.values()];
}

function Bag() {
  const state = useAppState();
  const t = useT();
  const lang = useLang();

  function handleDropOff() {
    const xp = state.pendingXp;
    const n = state.bag.length;
    dropOff();
    toast.success(t(`Dropped ${n} items — +${xp} points`, `ฝากขยะ ${n} ชิ้น — รับ +${xp} แต้ม`));
  }

  return (
    <AppShell>
      <div className="bg-leaf-deep px-4 pb-6 pt-3 text-primary-foreground">
        <div className="mx-auto max-w-[30rem]">
          <Link
            to="/"
            className="tap-scale inline-flex items-center gap-1 text-sm font-bold opacity-90"
          >
            <ArrowLeft className="h-4 w-4" /> {t("Back", "กลับ")}
          </Link>
          <div className="mt-3 flex items-center justify-between">
            <span className="rounded-full bg-leaf-light px-5 py-2 text-base font-extrabold text-leaf-deep">
              {t("Your bag", "ถุงขยะของคุณ")} ({state.bag.length})
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary">
              <Recycle className="h-6 w-6 text-primary-foreground" />
            </span>
          </div>
          <div className="card-soft mt-4 px-5 py-4 text-center text-foreground">
            <h2 className="text-base font-extrabold">{t("Pending rewards", "รางวัลที่รอรับ")}</h2>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-1 font-extrabold">
              <Zap className="h-4 w-4 text-primary" strokeWidth={2.75} /> {state.pendingXp}
            </span>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Unlocks next time you drop off your waste.", "จะปลดล็อกเมื่อคุณนำขยะไปฝากครั้งถัดไป")}
            </p>
          </div>
        </div>
      </div>

      <section className="bg-leaf px-4 pb-10 pt-4">
        <div className="mx-auto max-w-[30rem]">
          {state.bag.length === 0 ? (
            <div className="card-soft p-6 text-center">
              <span className="text-4xl">🛍️</span>
              <p className="mt-2 font-extrabold">{t("Your bag is empty", "ถุงขยะของคุณว่างเปล่า")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Scan packages to fill it up.", "สแกนแพ็กเกจเพื่อเติมถุงของคุณ")}
              </p>
              <Link
                to="/scan"
                className="tap-scale mt-4 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-extrabold text-primary-foreground"
              >
                {t("Scan & Sort", "สแกนขยะ")}
              </Link>
            </div>
          ) : (
            <>
              <div className="card-soft divide-y divide-border px-4">
                {groupByDay(state.bag).map((group, gi) => {
                  const firstItem = group[0];
                  if (!firstItem) return null;
                  return (
                    <div key={gi} className="py-3">
                      <p className="text-xs font-bold text-muted-foreground">
                        {formatDate(firstItem.ts, lang)}
                      </p>
                      <ul className="mt-2 space-y-3">
                        {group.map((item) => {
                          const p = productById(item.productId);
                          if (!p) return null;
                          const bin = binChip(p.parts[0]?.bin ?? "recyclable", t);
                          return (
                            <li key={item.id} className="flex items-center gap-3">
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf text-xl">
                                {p.emoji}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-extrabold">
                                  {t(p.name.en, p.name.th)}
                                </p>
                                <span className={`chip mt-1 ${bin.className}`}>♻ {bin.label}</span>
                              </div>
                              <div className="text-right text-[0.7rem] font-bold text-muted-foreground">
                                <p className="flex items-center justify-end gap-1">
                                  <Leaf className="h-3 w-3 text-primary" /> ~{p.co2g}
                                  {t("g", "ก.")}
                                </p>
                                <p className="flex items-center justify-end gap-1">
                                  <Zap className="h-3 w-3 text-primary" /> {p.xp}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleDropOff}
                className="tap-scale mt-4 w-full rounded-full bg-primary py-3.5 text-sm font-extrabold text-primary-foreground"
              >
                {t(`Drop off ${state.bag.length} items`, `ฝากขยะ ${state.bag.length} ชิ้น`)}
              </button>
            </>
          )}
        </div>
      </section>
    </AppShell>
  );
}
