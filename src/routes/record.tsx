import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { CheckCircle2, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DateField, TimeField } from "@/components/date-time-fields";
import { formatDate, parseDay } from "@/lib/format";
import { translate, useLang, useT, type Text } from "@/lib/i18n";
import {
  addWasteRecord,
  DEFAULT_ECOSYSTEM,
  ECOSYSTEMS,
  emptyRow,
  findWasteType,
  hasErrors,
  historyOwner,
  localDateTime,
  MAX_PHOTOS,
  newId,
  toRecord,
  totals,
  useWasteHistory,
  validateDraft,
  WASTE_GROUPS,
  type DraftErrors,
  type Photo,
  type WasteDraft,
  type WasteRecord,
  type WasteRow,
} from "@/lib/waste-record";

export const Route = createFileRoute("/record")({
  head: () => ({
    meta: [
      { title: translate("EnVaste — Waste Record", "EnVaste — บันทึกขยะ") },
      {
        name: "description",
        content: translate("Record the waste you collected.", "บันทึกข้อมูลขยะที่เก็บได้"),
      },
    ],
  }),
  component: RecordPage,
});

const SUBMIT_DELAY_MS = 600;
const NO_ERRORS: DraftErrors = { rows: {} };

const inputClass =
  "w-full min-w-0 rounded-2xl border border-input bg-background px-3 py-2.5 text-sm font-semibold outline-none focus:border-ring aria-[invalid=true]:border-destructive";

/** Date and time are filled in on the client so server and browser render the same HTML. */
function blankDraft(): WasteDraft {
  return {
    date: "",
    time: "",
    ecosystem: DEFAULT_ECOSYSTEM,
    location: "",
    activity: "",
    rows: [emptyRow()],
  };
}

function Field({
  label,
  error,
  group = false,
  children,
}: {
  label: string;
  error?: string | false | undefined;
  /** For controls with their own accessible names, which must not sit inside a <label>. */
  group?: boolean;
  children: ReactNode;
}) {
  const Wrapper = group ? "div" : "label";
  return (
    <div className="min-w-0">
      <Wrapper className="block">
        <span className="mb-1 block text-xs font-extrabold">{label}</span>
        {children}
      </Wrapper>
      {error && <p className="mt-1 text-xs font-bold text-destructive">{error}</p>}
    </div>
  );
}

function wasteName(typeId: string, t: (en: string, th: string) => string): string {
  const found = findWasteType(typeId);
  return found ? t(found.type.en, found.type.th) : typeId;
}

function HistoryItem({ record }: { record: WasteRecord }) {
  const t = useT();
  const lang = useLang();
  const day = parseDay(record.date);
  const ecosystem = ECOSYSTEMS.find((e) => e.value === record.ecosystem);
  return (
    <li className="rounded-2xl bg-leaf-light px-4 py-3">
      <p className="text-sm font-extrabold">{record.location}</p>
      <p className="text-xs font-bold text-muted-foreground">
        {day ? formatDate(day, lang) : record.date} {record.time} ·{" "}
        {ecosystem ? t(ecosystem.en, ecosystem.value) : record.ecosystem}
        {record.activity && ` · ${record.activity}`}
      </p>
      <ul className="mt-2 space-y-0.5 text-xs">
        {record.rows.map((row) => (
          <li key={row.id}>
            {wasteName(row.typeId, t)}: {row.count} {t("pcs", "ชิ้น")}, {row.weightKg}{" "}
            {t("kg", "กก.")}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs font-extrabold text-primary">
        {t("Total", "รวม")} {record.totalCount} {t("pcs", "ชิ้น")} · {record.totalKg} {t("kg", "กก.")}
      </p>
      {record.photos.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {record.photos.map((photo) => (
            <img
              key={photo.id}
              src={photo.url}
              alt={photo.name}
              className="h-12 w-12 rounded-xl object-cover"
            />
          ))}
        </div>
      )}
    </li>
  );
}

function RecordPage() {
  const t = useT();
  const history = useWasteHistory();
  const [draft, setDraft] = useState<WasteDraft>(blankDraft);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [errors, setErrors] = useState<DraftErrors>(NO_ERRORS);
  const [photoNote, setPhotoNote] = useState<Text | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<WasteRecord | null>(null);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;

  useEffect(() => {
    setDraft((d) => ({ ...d, ...localDateTime(new Date()) }));
    // Free preview URLs of photos that were never submitted.
    return () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
  }, []);

  const sum = totals(draft.rows);

  function update(patch: Partial<WasteDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(null);
  }

  function updateRow(id: string, patch: Partial<WasteRow>) {
    update({ rows: draft.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  }

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // allow picking the same file again after removing it
    const images = files.filter((f) => f.type.startsWith("image/"));
    const accepted = images.slice(0, MAX_PHOTOS - photos.length);
    setPhotos([
      ...photos,
      ...accepted.map((f) => ({ id: newId(), name: f.name, url: URL.createObjectURL(f) })),
    ]);
    setSaved(null);
    if (images.length < files.length) {
      setPhotoNote({ en: "Only image files can be attached.", th: "แนบได้เฉพาะไฟล์รูปภาพ" });
    } else if (accepted.length < images.length) {
      setPhotoNote({
        en: `Up to ${MAX_PHOTOS} photos.`,
        th: `แนบได้สูงสุด ${MAX_PHOTOS} รูป`,
      });
    } else {
      setPhotoNote(null);
    }
  }

  function removePhoto(photo: Photo) {
    URL.revokeObjectURL(photo.url);
    setPhotos(photos.filter((p) => p.id !== photo.id));
    setPhotoNote(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const found = validateDraft(draft, new Date());
    setErrors(found);
    setSaved(null);
    if (hasErrors(found)) return;

    const record = toRecord(draft, photos);
    setSubmitting(true);
    const owner = historyOwner();
    // The record now owns the preview URLs, so leaving the page must not free them.
    photosRef.current = [];
    // Stands in for the network request until there is a backend.
    window.setTimeout(() => {
      addWasteRecord(record, owner);
      setDraft({ ...blankDraft(), ...localDateTime(new Date()) });
      setPhotos([]);
      setPhotoNote(null);
      setSubmitting(false);
      setSaved(record);
    }, SUBMIT_DELAY_MS);
  }

  const dateError =
    errors.date === "future"
      ? t("Date is in the future", "วันที่อยู่ในอนาคต")
      : errors.date && t("Pick a date", "เลือกวันที่");
  const timeError =
    errors.time === "future"
      ? t("Time is in the future", "เวลาอยู่ในอนาคต")
      : errors.time && t("Pick a time", "เลือกเวลา");

  return (
    <AppShell>
      <div className="min-h-full bg-leaf px-4 pb-10 pt-5">
        <div className="mx-auto max-w-[30rem]">
          <h1 className="heading-display text-2xl">{t("Waste record", "บันทึกขยะ")}</h1>

          {saved && (
            <div
              role="status"
              className="mt-4 flex items-start gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm font-bold">
                {t("Record saved (on this device only for now)", "บันทึกแล้ว (เก็บในเครื่องชั่วคราว)")}
                <br />
                {saved.location} · {saved.totalCount} {t("pcs", "ชิ้น")} · {saved.totalKg}{" "}
                {t("kg", "กก.")}
              </p>
            </div>
          )}

          <form onSubmit={submit} noValidate className="mt-4 space-y-4">
            <fieldset disabled={submitting} className="min-w-0 space-y-4">
              <div className="card-soft space-y-3 p-4">
                <div className="space-y-3">
                  <Field group label={t("Date", "วันที่")} error={dateError}>
                    <DateField
                      label={t("Date", "วันที่")}
                      value={draft.date}
                      onChange={(date) => update({ date })}
                      invalid={Boolean(errors.date)}
                      className={inputClass}
                    />
                  </Field>
                  <Field group label={t("Time", "เวลา")} error={timeError}>
                    <TimeField
                      value={draft.time}
                      onChange={(time) => update({ time })}
                      invalid={Boolean(errors.time)}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Field
                  label={t("Ecosystem", "ระบบนิเวศ")}
                  error={errors.ecosystem && t("Pick an ecosystem", "เลือกระบบนิเวศ")}
                >
                  <select
                    value={draft.ecosystem}
                    onChange={(e) => update({ ecosystem: e.target.value })}
                    aria-invalid={Boolean(errors.ecosystem)}
                    className={inputClass}
                  >
                    {ECOSYSTEMS.map((e) => (
                      <option key={e.value} value={e.value}>
                        {t(e.en, e.value)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={t("Location", "สถานที่")}
                  error={errors.location && t("Enter a location", "กรอกสถานที่")}
                >
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => update({ location: e.target.value })}
                    aria-invalid={Boolean(errors.location)}
                    className={inputClass}
                  />
                </Field>
                <Field label={t("Activity (optional)", "กิจกรรม (ไม่บังคับ)")}>
                  <input
                    type="text"
                    value={draft.activity}
                    onChange={(e) => update({ activity: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="card-soft p-4">
                <h2 className="text-base font-extrabold">{t("Waste items", "รายการขยะ")}</h2>
                <ul className="mt-3 space-y-3">
                  {draft.rows.map((row, index) => {
                    const rowErrors = errors.rows[row.id] ?? {};
                    const group = findWasteType(row.typeId)?.group;
                    return (
                      <li key={row.id} className="space-y-2 rounded-2xl bg-leaf-light p-3">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <Field
                              label={`${t("Waste type", "ประเภทขยะ")} ${index + 1}`}
                              error={rowErrors.typeId && t("Pick a waste type", "เลือกประเภทขยะ")}
                            >
                              <select
                                value={row.typeId}
                                onChange={(e) => updateRow(row.id, { typeId: e.target.value })}
                                aria-invalid={Boolean(rowErrors.typeId)}
                                className={inputClass}
                              >
                                <option value="">{t("Select…", "เลือก…")}</option>
                                {WASTE_GROUPS.map((g) => (
                                  <optgroup key={g.en} label={t(g.en, g.th)}>
                                    {g.types.map((type) => (
                                      <option key={type.id} value={type.id}>
                                        {t(type.en, type.th)}
                                      </option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                            </Field>
                            {group && (
                              <p className="mt-1 text-xs font-bold text-muted-foreground">
                                ↳ {t(group.en, group.th)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              update({ rows: draft.rows.filter((r) => r.id !== row.id) })
                            }
                            disabled={draft.rows.length === 1}
                            aria-label={`${t("Remove row", "ลบแถว")} ${index + 1}`}
                            className="icon-btn mt-5 h-10 w-10 shrink-0 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Field
                            label={t("Count", "จำนวน")}
                            error={rowErrors.count && t("Whole number above 0", "จำนวนเต็มมากกว่า 0")}
                          >
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              step="1"
                              value={row.count}
                              onChange={(e) => updateRow(row.id, { count: e.target.value })}
                              aria-invalid={Boolean(rowErrors.count)}
                              className={inputClass}
                            />
                          </Field>
                          <Field
                            label={t("Weight (kg)", "น้ำหนัก (กก.)")}
                            error={rowErrors.weightKg && t("Must be above 0", "ต้องมากกว่า 0")}
                          >
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              value={row.weightKg}
                              onChange={(e) => updateRow(row.id, { weightKg: e.target.value })}
                              aria-invalid={Boolean(rowErrors.weightKg)}
                              className={inputClass}
                            />
                          </Field>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => update({ rows: [...draft.rows, emptyRow()] })}
                  className="tap-scale mt-3 flex w-full items-center justify-center gap-1 rounded-full border-2 border-dashed border-primary py-2.5 text-sm font-extrabold text-primary"
                >
                  <Plus className="h-4 w-4" /> {t("Add row", "เพิ่มรายการ")}
                </button>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-center" aria-live="polite">
                  <div className="rounded-2xl bg-sky-tip py-2 text-sky-tip-foreground">
                    <dt className="text-xs font-bold">{t("Total count", "รวมจำนวน")}</dt>
                    <dd data-testid="total-count" className="heading-display text-2xl">
                      {sum.count}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-sky-tip py-2 text-sky-tip-foreground">
                    <dt className="text-xs font-bold">{t("Total kg", "รวมกิโลกรัม")}</dt>
                    <dd data-testid="total-kg" className="heading-display text-2xl">
                      {sum.kg}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="card-soft p-4">
                <h2 className="text-base font-extrabold">
                  {t("Photos", "รูปถ่าย")} ({photos.length}/{MAX_PHOTOS})
                </h2>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {photos.map((photo) => (
                    <div key={photo.id} className="relative aspect-square">
                      <img
                        src={photo.url}
                        alt={photo.name}
                        className="h-full w-full rounded-2xl object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(photo)}
                        aria-label={`${t("Remove photo", "ลบรูป")} ${photo.name}`}
                        className="icon-btn absolute right-1 top-1 h-7 w-7"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <label className="tap-scale flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary text-primary focus-within:ring-2 focus-within:ring-ring">
                      <ImagePlus className="h-6 w-6" />
                      <span className="text-xs font-extrabold">{t("Add", "เพิ่ม")}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={addPhotos}
                        aria-label={t("Add photos", "เพิ่มรูป")}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
                {photoNote && (
                  <p className="mt-2 text-xs font-bold text-destructive">
                    {t(photoNote.en, photoNote.th)}
                  </p>
                )}
              </div>
            </fieldset>

            {hasErrors(errors) && (
              <p role="alert" className="text-center text-sm font-extrabold text-destructive">
                {t("Please fix the highlighted fields.", "กรุณาแก้ไขช่องที่ระบุ")}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="tap-scale w-full rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground disabled:opacity-40"
            >
              {submitting ? t("Saving…", "กำลังบันทึก…") : t("Save record", "บันทึกข้อมูล")}
            </button>
          </form>

          {history.length > 0 && (
            <section className="card-soft mt-6 p-4">
              <h2 className="text-base font-extrabold">
                {t("History", "ประวัติ")} ({history.length})
              </h2>
              <ul className="mt-3 space-y-2">
                {history.map((record) => (
                  <HistoryItem key={record.id} record={record} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
