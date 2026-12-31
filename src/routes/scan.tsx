import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Info, Leaf, SearchX, ThumbsUp, ThumbsDown, X, Zap } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { binChip, translate, useT, type Product, type Text } from "@/lib/i18n";
import { PRODUCTS, productById, productForBarcode } from "@/lib/products";
import { useSession } from "@/lib/session";
import { getSettings, updateSettings, useSettings } from "@/lib/settings";
import { scanItem, useAppState } from "@/lib/store";

export const Route = createFileRoute("/scan")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Scan & Sort", "EnVaste — สแกนขยะ") },
      {
        name: "description",
        content: translate(
          "Scan a package to learn which bin it belongs to.",
          "สแกนแพ็กเกจเพื่อดูว่าควรทิ้งถังไหน",
        ),
      },
      { property: "og:title", content: translate("EnVaste — Scan & Sort", "EnVaste — สแกนขยะ") },
      {
        property: "og:description",
        content: translate(
          "Scan a package to learn which bin it belongs to.",
          "สแกนแพ็กเกจเพื่อดูว่าควรทิ้งถังไหน",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ScanSort,
});

type Mode = "barcode" | "manual";

type CameraState = "starting" | "live" | "off" | "denied" | "unsupported" | "error";

type Scan =
  | { status: "idle" }
  | { status: "processing"; image: string }
  | { status: "done"; product: Product; image: string | null }
  | { status: "notFound"; image: string | null; reason: Text };

type BarcodeDetectorLike = {
  detect: (source: HTMLCanvasElement) => Promise<{ rawValue: string }[]>;
};

const MAX_FRAME_SIZE = 1280;
const MOCK_DELAY_MS = 900;

function drawFrame(
  source: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement | null {
  if (!width || !height) return null;
  const scale = Math.min(1, MAX_FRAME_SIZE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** `null` means this browser cannot read barcodes; an empty string means none was found. */
async function readBarcode(canvas: HTMLCanvasElement): Promise<string | null> {
  const Detector = (window as unknown as { BarcodeDetector?: new () => BarcodeDetectorLike })
    .BarcodeDetector;
  if (!Detector) return null;
  try {
    const codes = await new Detector().detect(canvas);
    return codes[0]?.rawValue ?? "";
  } catch {
    return null;
  }
}

function useCamera(enabled: boolean, ready: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [state, setState] = useState<CameraState>("starting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Wait until we know whose settings apply.
    if (!ready) return;
    // Read storage directly: the hook still holds defaults during hydration.
    if (!enabled || !getSettings().cameraAccess) {
      setState("off");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }

    const video = videoRef.current;
    let stream: MediaStream | null = null;
    // Bumped on every stop so a late getUserMedia result is discarded.
    let generation = 0;

    function stop() {
      generation += 1;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      if (video) video.srcObject = null;
    }

    async function start() {
      stop();
      if (document.visibilityState === "hidden") return;
      const current = generation;
      setState("starting");
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (current !== generation) {
          next.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = next;
        next.getVideoTracks().forEach((t) => t.addEventListener("ended", () => setState("error")));
        if (video) {
          video.srcObject = next;
          void video.play()?.catch(() => undefined);
        }
        if (current === generation) setState("live");
      } catch (error) {
        if (current !== generation) return;
        const name = error instanceof DOMException ? error.name : "";
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "error");
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        stop();
        setState("starting");
      } else {
        void start();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", handlePageShow);
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) void start();
    }
    void start();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", handlePageShow);
      stop();
    };
  }, [enabled, ready, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { videoRef, state, retry };
}

function EmptyState({
  reason,
  action,
  onAction,
}: {
  reason: string;
  action: string;
  onAction: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-6 text-center">
      <SearchX className="h-8 w-8 text-muted-foreground" />
      <p className="text-base font-extrabold">{t("Nothing found", "ไม่พบข้อมูล")}</p>
      <p className="text-xs font-bold text-muted-foreground">{reason}</p>
      <button
        type="button"
        onClick={onAction}
        className="tap-scale mt-1 rounded-full bg-primary px-5 py-2 text-xs font-extrabold text-primary-foreground"
      >
        {action}
      </button>
    </div>
  );
}

function ResultSheet({
  product,
  image,
  onRetake,
  onClose,
}: {
  product: Product;
  image: string | null;
  onRetake: () => void;
  onClose: () => void;
}) {
  const t = useT();

  function feedback(ok: boolean) {
    toast.success(
      ok
        ? t("Thanks! We got it right", "ขอบคุณ! เราทายถูก")
        : t("Thanks! We'll improve", "ขอบคุณ! เราจะปรับปรุง"),
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end"
      role="dialog"
      aria-label={t("Scan result", "ผลการสแกน")}
    >
      <button
        type="button"
        aria-label={t("Close", "ปิด")}
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative mx-auto w-full max-w-[30rem] animate-in slide-in-from-bottom duration-300">
        <div className="rounded-t-[2rem] bg-leaf-light px-5 pb-2 pt-3">
          <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-foreground/20" />
          <div className="flex items-center justify-between">
            <span className="xp-pill">
              <Zap className="h-4 w-4" strokeWidth={2.75} /> {product.xp} XP
            </span>
            <button
              type="button"
              onClick={onClose}
              className="icon-btn h-10 w-10"
              aria-label={t("Close", "ปิด")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="max-h-[70dvh] overflow-y-auto rounded-t-[1.5rem] bg-card px-5 pb-8 pt-4">
          {image && (
            <>
              <p className="mb-3 rounded-2xl bg-sky-tip px-4 py-2 text-xs font-bold text-sky-tip-foreground">
                {t(
                  "Local mock result, not real recognition. YOLO is not connected yet.",
                  "ผลจำลองในเครื่อง ไม่ใช่การจดจำภาพจริง รอเชื่อมต่อ YOLO",
                )}
              </p>
              <img
                src={image}
                alt={t("Captured package", "ภาพที่ถ่าย")}
                className="mb-3 h-32 w-full rounded-2xl object-cover"
              />
            </>
          )}
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-leaf text-2xl">
              {product.emoji}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold leading-tight">
                {t(product.name.en, product.name.th)}
              </h2>
              <p className="text-sm font-bold text-muted-foreground">
                {t(product.brand.en, product.brand.th)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {product.parts.map(({ part, bin }) => {
              const chip = binChip(bin, t);
              return (
                <div
                  key={part.en}
                  className="min-w-[13rem] shrink-0 rounded-2xl bg-leaf-light px-4 py-3"
                >
                  <p className="text-sm font-extrabold">{t(part.en, part.th)}</p>
                  <span className={`chip mt-2 ${chip.className}`}>
                    {chip.emoji} {chip.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-sky-tip px-4 py-3 text-sky-tip-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-sm font-semibold">
              <span className="font-extrabold">{t("Empty and Rinse", "เทออกและล้าง")}</span>
              <br />
              {t(product.tip.en, product.tip.th)}
            </p>
          </div>

          <div className="mt-3 flex items-center gap-4 text-xs font-bold text-muted-foreground">
            <span className="flex items-center gap-1">
              <Leaf className="h-3.5 w-3.5 text-primary" /> ~{product.co2g}
              {t("g", "ก.")} CO2
            </span>
            <Link to="/profile" className="underline">
              {t("Set area", "ตั้งค่าพื้นที่")}
            </Link>
          </div>
          <p className="mt-1 text-center text-[0.65rem] text-muted-foreground">
            {t(
              "Local rules may differ, set up your local area for accurate guidance.",
              "กฎแต่ละพื้นที่อาจต่างกัน ตั้งค่าพื้นที่เพื่อคำแนะนำที่แม่นยำ",
            )}
          </p>

          <div className="mt-4 flex items-center justify-between rounded-2xl bg-navy px-4 py-3 text-primary-foreground">
            <p className="text-sm font-extrabold">
              {t("Did we get this product right?", "เราทายถูกไหม?")}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => feedback(true)}
                aria-label={t("Yes", "ใช่")}
                className="icon-btn h-10 w-10"
              >
                <ThumbsUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => feedback(false)}
                aria-label={t("No", "ไม่ใช่")}
                className="icon-btn h-10 w-10"
              >
                <ThumbsDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={onRetake}
              className="tap-scale flex-1 rounded-full bg-leaf-light py-3 text-sm font-extrabold"
            >
              {t("Retake", "ถ่ายใหม่")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tap-scale flex-1 rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground"
            >
              {t("Clear", "ล้างผล")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScanSort() {
  // Bumped to abandon an in-flight mock inference (clear, retake or leaving the page).
  const runRef = useRef(0);
  const [mode, setMode] = useState<Mode>("barcode");
  const [scan, setScan] = useState<Scan>({ status: "idle" });
  const [pickerOpen, setPickerOpen] = useState(false);
  const { cameraAccess } = useSettings();
  const ready = useSession().status !== "loading";
  const { videoRef, state: camera, retry } = useCamera(cameraAccess, ready);
  const t = useT();
  const { bag } = useAppState();

  const live = camera === "live";
  const processing = scan.status === "processing";
  const image = scan.status === "idle" ? null : scan.image;
  const recent = bag.slice(-3).reverse();

  useEffect(() => () => void (runRef.current += 1), []);

  function clear() {
    runRef.current += 1;
    setScan({ status: "idle" });
  }

  function finish(product: Product, frame: string | null) {
    scanItem(product.id, product.xp);
    setScan({ status: "done", product, image: frame });
    toast.success(t(`+${product.xp} XP added to your bag`, `รับ +${product.xp} XP เข้าถุงขยะแล้ว`));
  }

  function fail(reason: Text, frame: string | null = null) {
    setScan({ status: "notFound", image: frame, reason });
  }

  async function process(canvas: HTMLCanvasElement) {
    const run = (runRef.current += 1);
    const frame = canvas.toDataURL("image/jpeg", 0.85);
    setScan({ status: "processing", image: frame });
    const [barcode] = await Promise.all([
      readBarcode(canvas),
      new Promise((resolve) => window.setTimeout(resolve, MOCK_DELAY_MS)),
    ]);
    if (run !== runRef.current) return;
    if (barcode === "") {
      fail({ en: "No barcode found in this photo.", th: "ไม่พบบาร์โค้ดในภาพนี้" }, frame);
      return;
    }
    // Mock: the catalog has no real barcodes yet, so pick a product from the code or the photo.
    finish(productForBarcode(barcode ?? frame), frame);
  }

  function capture() {
    if (processing) return;
    if (mode === "manual") {
      setPickerOpen(true);
      return;
    }
    const video = videoRef.current;
    if (!live || !video) {
      retry();
      return;
    }
    const canvas = drawFrame(video, video.videoWidth, video.videoHeight);
    if (!canvas) {
      toast.error(t("Camera is not ready yet", "กล้องยังไม่พร้อม ลองอีกครั้ง"));
      return;
    }
    void process(canvas);
  }

  const cameraMessage: Record<Exclude<CameraState, "live">, string> = {
    starting: t("Starting camera…", "กำลังเปิดกล้อง…"),
    off: t("Camera turned off in Profile", "ปิดกล้องในโปรไฟล์"),
    denied: t("Camera permission denied", "ไม่ได้รับอนุญาตให้ใช้กล้อง"),
    unsupported: t(
      "Camera needs HTTPS and a supported browser",
      "ต้องเปิดผ่าน HTTPS และเบราว์เซอร์ที่รองรับกล้อง",
    ),
    error: t("Camera unavailable", "เปิดกล้องไม่ได้"),
  };

  return (
    <AppShell>
      <div className="flex min-h-[calc(100dvh-13rem)] flex-col bg-leaf">
        <div className="mx-auto w-full max-w-[30rem] flex-1 px-3 pt-3">
          {/* Camera preview */}
          <div className="relative h-[26rem] overflow-hidden rounded-[2rem] bg-night">
            {/* Always mounted so the stream has an element to attach to. */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            {camera !== "live" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-night px-6 text-center text-primary-foreground/70">
                <Camera className="h-10 w-10" />
                <p className="text-xs font-bold">{cameraMessage[camera]}</p>
                {camera === "off" && (
                  <button
                    type="button"
                    onClick={() => updateSettings({ cameraAccess: true })}
                    className="text-xs font-bold underline"
                  >
                    {t("Turn camera on", "เปิดกล้อง")}
                  </button>
                )}
                {(camera === "denied" || camera === "error") && (
                  <button type="button" onClick={retry} className="text-xs font-bold underline">
                    {t("Try camera again", "ลองเปิดกล้องอีกครั้ง")}
                  </button>
                )}
              </div>
            )}

            {image && (
              <img
                src={image}
                alt={t("Captured package", "ภาพที่ถ่าย")}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}

            {processing && (
              <div
                role="status"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 px-6 text-center text-primary-foreground"
              >
                <span className="h-10 w-10 animate-spin rounded-full border-4 border-primary-foreground border-t-transparent" />
                <p className="text-sm font-extrabold">{t("Processing…", "กำลังประมวลผล…")}</p>
                <p className="text-xs font-bold">
                  {t(
                    "Local mock inference, pending YOLO integration",
                    "ประมวลผลจำลองในเครื่อง รอเชื่อมต่อ YOLO",
                  )}
                </p>
              </div>
            )}

            <div className="absolute left-1/2 top-3 flex -translate-x-1/2 gap-1 rounded-full bg-black/60 p-1 text-xs font-bold text-primary-foreground">
              <button
                type="button"
                onClick={() => setMode("barcode")}
                className={`rounded-full px-3 py-1 ${mode === "barcode" ? "bg-primary-foreground text-foreground" : ""}`}
              >
                {t("Barcode", "บาร์โค้ด")}
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`rounded-full px-3 py-1 ${mode === "manual" ? "bg-primary-foreground text-foreground" : ""}`}
              >
                {t("No barcode", "ไม่มีบาร์โค้ด")}
              </button>
            </div>

            {mode === "barcode" && live && !image && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div className="h-40 w-56 rounded-3xl border-4 border-white/80" />
                <p className="rounded-full bg-black/50 px-4 py-1.5 text-center text-xs font-bold text-primary-foreground">
                  {t("Point the camera towards the package's barcode", "ชี้กล้องไปที่บาร์โค้ดบนบรรจุภัณฑ์")}
                </p>
              </div>
            )}
          </div>

          {/* Capture */}
          <div className="flex items-center justify-center gap-8 py-5">
            <button
              type="button"
              onClick={capture}
              disabled={processing || (mode === "barcode" && !live)}
              aria-label={t("Scan package", "สแกนแพ็กเกจ")}
              className="tap-scale flex h-16 w-16 items-center justify-center rounded-full border-4 border-card bg-primary text-primary-foreground shadow-lg disabled:opacity-60"
            >
              <Camera className="h-7 w-7" />
            </button>
          </div>
          <p className="text-center text-xs font-bold text-muted-foreground">
            {mode === "manual"
              ? t("Tap to pick what you're throwing away", "แตะเพื่อเลือกสิ่งที่คุณจะทิ้ง")
              : live
                ? t("Tap to scan a barcode", "แตะเพื่อสแกนบาร์โค้ด")
                : t("Allow camera access to scan", "อนุญาตให้ใช้กล้องเพื่อสแกน")}
          </p>

          <div className="space-y-3 py-6">
            {scan.status === "notFound" ? (
              <EmptyState
                reason={t(scan.reason.en, scan.reason.th)}
                action={t("Try again", "ลองอีกครั้ง")}
                onAction={clear}
              />
            ) : recent.length === 0 ? (
              <EmptyState
                reason={t("No scan results or recent items yet.", "ยังไม่มีผลการสแกนหรือรายการล่าสุด")}
                action={t("Scan now", "เริ่มสแกน")}
                onAction={capture}
              />
            ) : (
              <section>
                <h2 className="mb-2 text-sm font-extrabold">{t("Recent items", "รายการล่าสุด")}</h2>
                <ul className="space-y-2">
                  {recent.map((item) => {
                    const product = productById(item.productId);
                    return (
                      <li
                        key={item.id}
                        className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3"
                      >
                        <span className="text-2xl">{product?.emoji ?? "❔"}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold">
                            {product
                              ? t(product.name.en, product.name.th)
                              : t("Unknown item", "ไม่พบข้อมูล")}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {product
                              ? t(product.brand.en, product.brand.th)
                              : t("This item is no longer listed", "สินค้านี้ไม่อยู่ในรายการแล้ว")}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Manual picker */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end"
          role="dialog"
          aria-label={t("Pick a package", "เลือกบรรจุภัณฑ์")}
        >
          <button
            type="button"
            aria-label={t("Close", "ปิด")}
            onClick={() => setPickerOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <div className="relative mx-auto max-h-[70dvh] w-full max-w-[30rem] overflow-y-auto rounded-t-[2rem] bg-card px-5 pb-8 pt-4">
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/20" />
            <div className="mb-2 flex items-center justify-between">
              <h2 className="heading-display text-xl">
                {t("What are you tossing?", "วันนี้ทิ้งอะไร?")}
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="icon-btn h-9 w-9"
                aria-label={t("Close", "ปิด")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2">
              {PRODUCTS.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      runRef.current += 1;
                      finish(p, null);
                    }}
                    className="tap-scale flex w-full items-center gap-3 rounded-2xl bg-leaf-light px-4 py-3 text-left"
                  >
                    <span className="text-2xl">{p.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold">
                        {t(p.name.en, p.name.th)}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t(p.brand.en, p.brand.th)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {scan.status === "done" && (
        <ResultSheet
          product={scan.product}
          image={scan.image}
          onRetake={() => {
            clear();
            // A manual pick has no photo to retake, so reopen the list instead.
            if (!scan.image) setPickerOpen(true);
          }}
          onClose={clear}
        />
      )}
    </AppShell>
  );
}
