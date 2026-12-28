"use client";

import { useState } from "react";
import { CalendarX2, ChevronDown, Loader2, Phone, Stethoscope } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { cn } from "@/src/lib/utils";
import {
  formatClock,
  friendlyDateWithDay,
  getDisplayStatus,
  sittingLabel,
  splitAppointmentDateTime,
  type ApiAppointment,
} from "./appointment";
import { APPT_UI, StatusBadge } from "./StatusBadge";
import { DurationChip, NoteBlock, StaffOnly, VISIT_TONE, type VisitTone } from "./VisitNotes";

/** History rows shown at first, and added by each "Show more". */
const HISTORY_PAGE = 5;

function VisitMeta({ visit: v }: { visit: ApiAppointment }) {
  const sitting = sittingLabel(v);
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {sitting && <span className="font-semibold text-foreground">{sitting}</span>}
      <DurationChip minutes={v.duration_minutes} />
      {v.doctor?.full_name && (
        <span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" aria-hidden />{v.doctor.full_name}</span>
      )}
      {v.reference_code && <span>{v.reference_code}</span>}
    </div>
  );
}

function VisitNotesBody({ visit: v, tone }: { visit: ApiAppointment; tone: VisitTone }) {
  return (
    <div className="mt-3 space-y-2">
      {v.status === "CANCELLED" && (
        <p className="text-xs text-muted-foreground">Cancelled: {v.cancellation_reason || "No reason given"}</p>
      )}
      {v.visit_note && <NoteBlock tone={tone} label="Plan" text={v.visit_note} />}
      {v.work_done_note && <NoteBlock tone={tone} label="Work done" text={v.work_done_note} />}
      {!v.visit_note && !v.work_done_note && <p className="text-xs text-muted-foreground">No notes written.</p>}
    </div>
  );
}

function visitWhen(v: ApiAppointment, todayYmd: string) {
  const { date, minutes } = splitAppointmentDateTime(v.appointment_datetime);
  const clock = formatClock(minutes);
  return `${friendlyDateWithDay(date, todayYmd)} · ${clock.time} ${clock.period}`;
}

function VisitCard({ visit: v, todayYmd, tone }: { visit: ApiAppointment; todayYmd: string; tone: "current" | "next" }) {
  return (
    <article className={cn(APPT_UI.card, "p-4", tone === "current" ? "border-[#1F7A4A]/40" : "border-blue-300 dark:border-blue-500/40")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className={cn("text-sm font-semibold", APPT_UI.ink)}>{visitWhen(v, todayYmd)}</h4>
        <StatusBadge status={getDisplayStatus(v)} />
      </div>
      <VisitMeta visit={v} />
      <VisitNotesBody visit={v} tone={tone} />
    </article>
  );
}

/** One closed line per old visit; opens to its notes. */
function HistoryRow({ visit: v, todayYmd }: { visit: ApiAppointment; todayYmd: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-[#E3E9E5] last:border-b-0 dark:border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className={cn("text-sm font-medium", APPT_UI.ink)}>{visitWhen(v, todayYmd)}</span>
            <StatusBadge status={getDisplayStatus(v)} />
          </span>
          {!open && (v.work_done_note || v.visit_note) && (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{v.work_done_note || v.visit_note}</span>
          )}
        </span>
        <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="px-4 pb-4">
          <VisitMeta visit={v} />
          <VisitNotesBody visit={v} tone="past" />
        </div>
      )}
    </li>
  );
}

function SectionTitle({ tone, children }: { tone: VisitTone; children: React.ReactNode }) {
  return <h3 className={cn("mb-2 text-sm font-semibold", tone === "past" ? APPT_UI.ink : VISIT_TONE[tone].label)}>{children}</h3>;
}

interface AppointmentOverviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: ApiAppointment;
  /** Every visit of this patient; undefined while loading or if it failed. */
  visits: ApiAppointment[] | undefined;
  loading: boolean;
  /** The next booked visit after this one. */
  next: ApiAppointment | null;
  todayYmd: string;
}

/** One place for the whole story: this visit, the next one, and the rest as
 * history (newest first) - each with its staff-only notes. Read-only. */
export function AppointmentOverviewDialog({ open, onOpenChange, appointment: a, visits, loading, next, todayYmd }: AppointmentOverviewDialogProps) {
  const [shown, setShown] = useState(HISTORY_PAGE);
  const history = (visits ?? [])
    .filter((v) => v.id !== a.id && v.id !== next?.id)
    .sort((x, y) => y.appointment_datetime.localeCompare(x.appointment_datetime));
  const left = history.length - shown;
  const patientLine = [a.patient?.uhid, a.patient?.age != null ? `${a.patient.age}y` : null, a.patient?.gender].filter(Boolean).join(" · ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="pl-6 text-left">
          <DialogTitle className="text-xl">{a.patient?.full_name ?? "Unknown patient"}</DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {patientLine && <span>{patientLine}</span>}
              {a.patient?.phone && (
                <a href={`tel:${a.patient.phone}`} className="inline-flex items-center gap-1 hover:underline">
                  <Phone className="h-3.5 w-3.5" aria-hidden />{a.patient.phone}
                </a>
              )}
              <StaffOnly />
            </div>
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading visits" /></div>
        ) : !visits ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Couldn&rsquo;t load the visits. Close this and try again.</p>
        ) : (
          <div className="min-w-0 space-y-6">
            <section aria-label="This visit">
              <SectionTitle tone="current">This visit</SectionTitle>
              <VisitCard visit={a} todayYmd={todayYmd} tone="current" />
            </section>
            <section aria-label="Next visit">
              <SectionTitle tone="next">Next visit</SectionTitle>
              {next ? (
                <VisitCard visit={next} todayYmd={todayYmd} tone="next" />
              ) : (
                <p className="flex items-center gap-2 rounded-xl border border-dashed border-[#E3E9E5] px-4 py-3 text-sm text-muted-foreground dark:border-border">
                  <CalendarX2 className="h-4 w-4" aria-hidden />No next visit booked.
                </p>
              )}
            </section>
            {history.length > 0 && (
              <section aria-label="History">
                <SectionTitle tone="past">
                  History <span className="font-normal text-muted-foreground">· {history.length} {history.length === 1 ? "visit" : "visits"}</span>
                </SectionTitle>
                <ul className={cn(APPT_UI.card, "overflow-hidden")}>
                  {history.slice(0, shown).map((v) => <HistoryRow key={v.id} visit={v} todayYmd={todayYmd} />)}
                </ul>
                {left > 0 && (
                  <Button variant="outline" size="sm" className="mt-3 w-full shadow-none" onClick={() => setShown(shown + HISTORY_PAGE)}>
                    Show {Math.min(left, HISTORY_PAGE)} more ({left} left)
                  </Button>
                )}
              </section>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
