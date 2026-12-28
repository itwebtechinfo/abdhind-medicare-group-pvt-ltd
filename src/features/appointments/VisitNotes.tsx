"use client";

import { useState } from "react";
import { Clock3, Loader2, Lock, NotebookPen, Pencil } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { cn } from "@/src/lib/utils";
import {
  DEFAULT_DURATION_MINUTES,
  DURATION_HOURS,
  DURATION_MINUTES,
  NOTE_MAX_LENGTH,
  formatDuration,
  friendlyDate,
  splitAppointmentDateTime,
  type ApiAppointment,
  type VisitNotesPayload,
} from "./appointment";
import { NoteQuickAdd } from "./NoteQuickAdd";
import { APPT_UI } from "./StatusBadge";

/* Staff-only visit notes: the plan + expected length (Book next / Edit) and
 * what was done (Mark done / Edit). Information only - nothing here is ever
 * sent to the patient, and the duration doesn't block extra slots. */

export function StaffOnly({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground", className)}>
      <Lock className="h-3 w-3" aria-hidden />
      Staff only
    </span>
  );
}

export function DurationChip({ minutes, className }: { minutes: number | null | undefined; className?: string }) {
  const label = formatDuration(minutes);
  if (!label) return null;
  return (
    <span
      title="Expected duration"
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F3EC] px-2 py-0.5 text-[11px] font-semibold text-[#1F7A4A] dark:bg-emerald-500/15 dark:text-emerald-300",
        className
      )}
    >
      <Clock3 className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}

const selectClass =
  "h-9 rounded-lg border border-input bg-background px-2.5 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

/** Hours 0-3 + minutes 0-50 (steps of 10). value/onChange in total minutes. */
export function DurationPicker({ id, value, onChange, disabled }: {
  id: string;
  value: number;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}) {
  const hours = Math.floor(value / 60);
  const mins = value % 60;
  return (
    <div>
      <label htmlFor={`${id}-h`} className="mb-1.5 block text-sm font-medium">
        Duration <span className="font-normal text-muted-foreground">(for reference)</span>
      </label>
      <div className="flex items-center gap-2">
        <select
          id={`${id}-h`}
          aria-label="Hours"
          className={selectClass}
          value={hours}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value) * 60 + mins)}
        >
          {DURATION_HOURS.map((h) => <option key={h} value={h}>{h} hr</option>)}
        </select>
        <select
          aria-label="Minutes"
          className={selectClass}
          value={mins}
          disabled={disabled}
          onChange={(e) => onChange(hours * 60 + Number(e.target.value))}
        >
          {DURATION_MINUTES.map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
        {value === 0 && <span className="text-xs text-muted-foreground">No duration</span>}
      </div>
    </div>
  );
}

export function NoteField({ id, label, value, onChange, placeholder, disabled, staffBadge = true }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Off inside the Visit notes card, which already says "Staff only". */
  staffBadge?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-center gap-2 text-sm font-medium">
        <span>
          {label} <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        {staffBadge && <StaffOnly className="ml-auto" />}
      </label>
      <Textarea
        id={id}
        // Grows with the lines Quick add writes, then scrolls.
        rows={Math.min(8, Math.max(3, value.split("\n").length))}
        maxLength={NOTE_MAX_LENGTH}
        className="min-h-[72px] resize-none"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <NoteQuickAdd id={id} label={label} value={value} onChange={onChange} maxLength={NOTE_MAX_LENGTH} disabled={disabled} />
    </div>
  );
}

/** One-line preview: duration chip + the most useful note (work done once the visit is done). */
export function NoteSummary({ a, className }: { a: Pick<ApiAppointment, "status" | "visit_note" | "work_done_note" | "duration_minutes">; className?: string }) {
  const text = a.status === "COMPLETED" ? a.work_done_note || a.visit_note : a.visit_note;
  if (!text && !formatDuration(a.duration_minutes)) return null;
  return (
    <div className={cn("mt-1 flex min-w-0 items-center gap-1.5", className)}>
      <DurationChip minutes={a.duration_minutes} />
      {text && (
        <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground" title={text}>
          <NotebookPen className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">{text}</span>
        </span>
      )}
    </div>
  );
}

interface NoteGroup {
  /** Tooth (or treatment) shared by the lines; null for text typed by hand. */
  tag: string | null;
  lines: string[];
}

/** Quick add writes "Q4 · 1st Molar | RCT | Single Sitting". Neighbouring lines
 * with the same first part are shown under one tag; other text stays as typed. */
function groupNote(text: string): NoteGroup[] {
  const groups: NoteGroup[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const [first, ...rest] = line.split(" | ");
    const tag = rest.length > 0 ? first.trim() : null;
    const body = tag ? rest.join(" – ") : line;
    const last = groups[groups.length - 1];
    if (last && last.tag === tag) last.lines.push(body);
    else groups.push({ tag, lines: [body] });
  }
  return groups;
}

/** Which visit a note belongs to - one colour each, the same everywhere:
 * this visit green, next visit blue, earlier visits grey. */
export type VisitTone = "current" | "next" | "past";

export const VISIT_TONE: Record<VisitTone, { block: string; label: string; tag: string }> = {
  current: {
    block: "border-l-[#1F7A4A] bg-[#F1F8F4] dark:border-l-emerald-400 dark:bg-emerald-500/10",
    label: "text-[#1F7A4A] dark:text-emerald-300",
    tag: "bg-[#DCEFE4] text-[#1F7A4A] dark:bg-emerald-500/20 dark:text-emerald-200",
  },
  next: {
    block: "border-l-blue-600 bg-blue-50 dark:border-l-blue-400 dark:bg-blue-500/10",
    label: "text-blue-700 dark:text-blue-300",
    tag: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200",
  },
  past: {
    block: "border-l-slate-300 bg-[#F5F7F6] dark:border-l-slate-600 dark:bg-muted/40",
    label: "text-muted-foreground",
    tag: "bg-slate-200 text-slate-700 dark:bg-slate-500/30 dark:text-slate-200",
  },
};

/** A note in a coloured block, grouped by tooth. */
export function NoteBlock({ label, text, tone, extra }: { label: string; text: string | null; tone: VisitTone; extra?: React.ReactNode }) {
  const styles = VISIT_TONE[tone];
  return (
    <div className={cn("rounded-lg border-l-4 px-3 py-2.5", styles.block)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-[11px] font-semibold uppercase tracking-wide", styles.label)}>{label}</p>
        {extra}
      </div>
      <div className={cn("mt-1.5 space-y-2 text-sm", APPT_UI.ink)}>
        {!text && <p className="text-muted-foreground">No plan written</p>}
        {text && groupNote(text).map((group, i) => (
          <div key={i}>
            {group.tag && (
              <span className={cn("mb-1 inline-block rounded-md px-2 py-0.5 text-xs font-semibold", styles.tag)}>{group.tag}</span>
            )}
            <ul className={cn("space-y-0.5", group.tag && "pl-2")}>
              {group.lines.map((line, k) => <li key={k} className="whitespace-pre-wrap break-words">{line}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

interface VisitNotesSectionProps {
  appointment: ApiAppointment;
  /** The patient's latest earlier completed visit (for "Last visit"). */
  previous: ApiAppointment | null;
  /** The patient's next booked visit after this one. */
  next: ApiAppointment | null;
  todayYmd: string;
  canEdit: boolean;
  busy: boolean;
  onSave: (payload: VisitNotesPayload) => Promise<boolean>;
}

/** Drawer card: plan for this visit, last visit's work, work done - with Edit. */
export function VisitNotesSection({ appointment: a, previous, next, todayYmd, canEdit, busy, onSave }: VisitNotesSectionProps) {
  const [editing, setEditing] = useState(false);
  const [plan, setPlan] = useState("");
  const [work, setWork] = useState("");
  const [duration, setDuration] = useState(DEFAULT_DURATION_MINUTES);

  const isDone = a.status === "COMPLETED";
  const lastWork = previous?.work_done_note ?? null;
  const nextHasNotes = Boolean(next && (next.visit_note || formatDuration(next.duration_minutes)));
  const hasNotes = Boolean(a.visit_note || a.work_done_note || formatDuration(a.duration_minutes) || lastWork || nextHasNotes);
  // Cancelled visits with nothing written: nothing to show or plan.
  if (!hasNotes && (!canEdit || a.status === "CANCELLED")) return null;

  const startEdit = () => {
    setPlan(a.visit_note ?? "");
    setWork(a.work_done_note ?? "");
    setDuration(a.duration_minutes ?? DEFAULT_DURATION_MINUTES);
    setEditing(true);
  };

  const save = async () => {
    const payload: VisitNotesPayload = { visit_note: plan.trim(), duration_minutes: duration };
    if (isDone) payload.work_done_note = work.trim();
    if (await onSave(payload)) setEditing(false);
  };

  const nextDate = next ? friendlyDate(splitAppointmentDateTime(next.appointment_datetime).date, todayYmd) : "";
  const prevDate = previous ? friendlyDate(splitAppointmentDateTime(previous.appointment_datetime).date, todayYmd) : "";

  return (
    <section className={cn(APPT_UI.card, "p-4")} aria-label="Visit notes">
      <div className="mb-3 flex items-center gap-2">
        <NotebookPen className="h-4 w-4 text-[#1F7A4A] dark:text-emerald-400" aria-hidden />
        <h3 className={cn("text-sm font-semibold", APPT_UI.ink)}>Visit notes</h3>
        <StaffOnly />
        {canEdit && !editing && (
          <button
            type="button"
            onClick={startEdit}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-[#1F7A4A] hover:bg-[#E8F3EC] dark:text-primary dark:hover:bg-primary/10"
          >
            <Pencil className="h-3 w-3" aria-hidden />
            {a.visit_note || a.work_done_note || a.duration_minutes ? "Edit" : "Add"}
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-4">
          <NoteField id="notes-plan" label="Plan for this visit" value={plan} onChange={setPlan} disabled={busy} staffBadge={false}
            placeholder="e.g. Canal filling and crown measurement" />
          <DurationPicker id="notes-duration" value={duration} onChange={setDuration} disabled={busy} />
          {isDone && (
            <NoteField id="notes-work" label="Work done" value={work} onChange={setWork} disabled={busy} staffBadge={false}
              placeholder="What was done at this visit" />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button>
            <Button size="sm" className={APPT_UI.primaryButton} onClick={save} disabled={busy}>
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save notes
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {(a.visit_note || formatDuration(a.duration_minutes)) && (
            <NoteBlock tone="current" label="This visit · Plan" text={a.visit_note} extra={<DurationChip minutes={a.duration_minutes} />} />
          )}
          {a.work_done_note && <NoteBlock tone="current" label="This visit · Work done" text={a.work_done_note} />}
          {next && nextHasNotes && (
            <NoteBlock tone="next" label={`Next visit · ${nextDate}`} text={next.visit_note} extra={<DurationChip minutes={next.duration_minutes} />} />
          )}
          {lastWork && <NoteBlock tone="past" label={`Last visit · ${prevDate}`} text={lastWork} />}
          {!hasNotes && (
            <p className="text-sm text-muted-foreground">No notes yet. Only staff can see notes added here.</p>
          )}
        </div>
      )}
    </section>
  );
}
