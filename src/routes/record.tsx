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
import { bi } from "@/lib/i18n";
import {
  addWasteRecord,
  DEFAULT_ECOSYSTEM,
  ECOSYSTEMS,
  emptyRow,
  findWasteType,
  hasErrors,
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
      { title: "EnVaste — Waste Record · บันทึกขยะ" },
      { name: "description", content: "Record the waste you collected. บันทึกข้อมูลขยะที่เก็บได้" },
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
  children,
}: {
  label: string;
  error?: string | false | undefined;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="mb-1 block text-xs font-extrabold">{label}</span>
        {children}
      </label>
      {error && <p className="mt-1 text-xs font-bold text-destructive">{error}</p>}
    </div>
  );
}

function HistoryItem({ record }: { record: WasteRecord }) {
  return (
    <li className="rounded-2xl bg-leaf-light px-4 py-3">
      <p className="text-sm font-extrabold">{record.location}</p>
      <p className="text-xs font-bold text-muted-foreground">
        {record.date} {record.time} · {record.ecosystem}
        {record.activity && ` · ${record.activity}`}
      </p>
      <ul className="mt-2 space-y-0.5 text-xs">
        {record.rows.map((row) => (
          <li key={row.id}>
            {findWasteType(row.typeId)?.type.th}: {row.count} {bi("pcs", "ชิ้น")}, {row.weightKg}{" "}
            {bi("kg", "กก.")}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs font-extrabold text-primary">
        {bi("Total", "รวม")} {record.totalCount} {bi("pcs", "ชิ้น")} · {record.totalKg}{" "}
        {bi("kg", "กก.")}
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
  const history = useWasteHistory();
  const [draft, setDraft] = useState<WasteDraft>(blankDraft);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [errors, setErrors] = useState<DraftErrors>(NO_ERRORS);
  const [photoNote, setPhotoNote] = useState("");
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
      setPhotoNote(bi("Only image files can be attached.", "แนบได้เฉพาะไฟล์รูปภาพ"));
    } else if (accepted.length < images.length) {
      setPhotoNote(bi(`Up to ${MAX_PHOTOS} photos.`, `แนบได้สูงสุด ${MAX_PHOTOS} รูป`));
    } else {
      setPhotoNote("");
    }
  }

  function removePhoto(photo: Photo) {
    URL.revokeObjectURL(photo.url);
    setPhotos(photos.filter((p) => p.id !== photo.id));
    setPhotoNote("");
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
    // The record now owns the preview URLs, so leaving the page must not free them.
    photosRef.current = [];
    // Stands in for the network request until there is a backend.
    window.setTimeout(() => {
      addWasteRecord(record);
      setDraft({ ...blankDraft(), ...localDateTime(new Date()) });
      setPhotos([]);
      setPhotoNote("");
      setSubmitting(false);
      setSaved(record);
    }, SUBMIT_DELAY_MS);
  }

  const dateError =
    errors.date === "future"
      ? bi("Date is in the future", "วันที่อยู่ในอนาคต")
      : errors.date && bi("Pick a date", "เลือกวันที่");
  const timeError =
    errors.time === "future"
      ? bi("Time is in the future", "เวลาอยู่ในอนาคต")
      : errors.time && bi("Pick a time", "เลือกเวลา");

  return (
    <AppShell>
      <div className="min-h-full bg-leaf px-4 pb-10 pt-5">
        <div className="mx-auto max-w-[30rem]">
          <h1 className="heading-display text-2xl">
            Waste record <span className="th-sub text-sm">บันทึกขยะ</span>
          </h1>

          {saved && (
            <div
              role="status"
              className="mt-4 flex items-start gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm font-bold">
                {bi("Record saved (on this device only for now)", "บันทึกแล้ว (เก็บในเครื่องชั่วคราว)")}
                <br />
                {saved.location} · {saved.totalCount} {bi("pcs", "ชิ้น")} · {saved.totalKg}{" "}
                {bi("kg", "กก.")}
              </p>
            </div>
          )}

          <form onSubmit={submit} noValidate className="mt-4 space-y-4">
            <fieldset disabled={submitting} className="min-w-0 space-y-4">
              <div className="card-soft space-y-3 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label={bi("Date", "วันที่")} error={dateError}>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => update({ date: e.target.value })}
                      aria-invalid={Boolean(errors.date)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label={bi("Time", "เวลา")} error={timeError}>
                    <input
                      type="time"
                      value={draft.time}
                      onChange={(e) => update({ time: e.target.value })}
                      aria-invalid={Boolean(errors.time)}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Field
                  label={bi("Ecosystem", "ระบบนิเวศ")}
                  error={errors.ecosystem && bi("Pick an ecosystem", "เลือกระบบนิเวศ")}
                >
                  <select
                    value={draft.ecosystem}
                    onChange={(e) => update({ ecosystem: e.target.value })}
                    aria-invalid={Boolean(errors.ecosystem)}
                    className={inputClass}
                  >
                    {ECOSYSTEMS.map((e) => (
                      <option key={e.value} value={e.value}>
                        {bi(e.en, e.value)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={bi("Location", "สถานที่")}
                  error={errors.location && bi("Enter a location", "กรอกสถานที่")}
                >
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => update({ location: e.target.value })}
                    aria-invalid={Boolean(errors.location)}
                    className={inputClass}
                  />
                </Field>
                <Field label={bi("Activity (optional)", "กิจกรรม (ไม่บังคับ)")}>
                  <input
                    type="text"
                    value={draft.activity}
                    onChange={(e) => update({ activity: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="card-soft p-4">
                <h2 className="text-base font-extrabold">{bi("Waste items", "รายการขยะ")}</h2>
                <ul className="mt-3 space-y-3">
                  {draft.rows.map((row, index) => {
                    const rowErrors = errors.rows[row.id] ?? {};
                    const group = findWasteType(row.typeId)?.group;
                    return (
                      <li key={row.id} className="space-y-2 rounded-2xl bg-leaf-light p-3">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <Field
                              label={`${bi("Waste type", "ประเภทขยะ")} ${index + 1}`}
                              error={rowErrors.typeId && bi("Pick a waste type", "เลือกประเภทขยะ")}
                            >
                              <select
                                value={row.typeId}
                                onChange={(e) => updateRow(row.id, { typeId: e.target.value })}
                                aria-invalid={Boolean(rowErrors.typeId)}
                                className={inputClass}
                              >
                                <option value="">{bi("Select…", "เลือก…")}</option>
                                {WASTE_GROUPS.map((g) => (
                                  <optgroup key={g.en} label={bi(g.en, g.th)}>
                                    {g.types.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {bi(t.en, t.th)}
                                      </option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                            </Field>
                            {group && (
                              <p className="mt-1 text-xs font-bold text-muted-foreground">
                                ↳ {bi(group.en, group.th)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              update({ rows: draft.rows.filter((r) => r.id !== row.id) })
                            }
                            disabled={draft.rows.length === 1}
                            aria-label={`${bi("Remove row", "ลบแถว")} ${index + 1}`}
                            className="icon-btn mt-5 h-10 w-10 shrink-0 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Field
                            label={bi("Count", "จำนวน")}
                            error={
                              rowErrors.count && bi("Whole number above 0", "จำนวนเต็มมากกว่า 0")
                            }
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
                            label={bi("Weight (kg)", "น้ำหนัก (กก.)")}
                            error={rowErrors.weightKg && bi("Must be above 0", "ต้องมากกว่า 0")}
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
                  <Plus className="h-4 w-4" /> {bi("Add row", "เพิ่มรายการ")}
                </button>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-center" aria-live="polite">
                  <div className="rounded-2xl bg-sky-tip py-2 text-sky-tip-foreground">
                    <dt className="text-xs font-bold">{bi("Total count", "รวมจำนวน")}</dt>
                    <dd data-testid="total-count" className="heading-display text-2xl">
                      {sum.count}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-sky-tip py-2 text-sky-tip-foreground">
                    <dt className="text-xs font-bold">{bi("Total kg", "รวมกิโลกรัม")}</dt>
                    <dd data-testid="total-kg" className="heading-display text-2xl">
                      {sum.kg}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="card-soft p-4">
                <h2 className="text-base font-extrabold">
                  {bi("Photos", "รูปถ่าย")} ({photos.length}/{MAX_PHOTOS})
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
                        aria-label={`${bi("Remove photo", "ลบรูป")} ${photo.name}`}
                        className="icon-btn absolute right-1 top-1 h-7 w-7"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <label className="tap-scale flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary text-primary focus-within:ring-2 focus-within:ring-ring">
                      <ImagePlus className="h-6 w-6" />
                      <span className="text-xs font-extrabold">{bi("Add", "เพิ่ม")}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={addPhotos}
                        aria-label={bi("Add photos", "เพิ่มรูป")}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
                {photoNote && (
                  <p className="mt-2 text-xs font-bold text-destructive">{photoNote}</p>
                )}
              </div>
            </fieldset>

            {hasErrors(errors) && (
              <p role="alert" className="text-center text-sm font-extrabold text-destructive">
                {bi("Please fix the highlighted fields.", "กรุณาแก้ไขช่องที่ระบุ")}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="tap-scale w-full rounded-full bg-primary py-3 text-sm font-extrabold text-primary-foreground disabled:opacity-40"
            >
              {submitting ? bi("Saving…", "กำลังบันทึก…") : bi("Save record", "บันทึกข้อมูล")}
            </button>
          </form>

          {history.length > 0 && (
            <section className="card-soft mt-6 p-4">
              <h2 className="text-base font-extrabold">
                {bi("History", "ประวัติ")} ({history.length})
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
