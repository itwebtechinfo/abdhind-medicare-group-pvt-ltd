"use client";

import { formatTime12 } from "@/src/lib/time";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { usePermission } from "@/src/hooks/usePermission";
import { doctorService } from "@/src/features/doctors/doctor";
import { publicBookingService } from "@/src/features/public-booking/public-booking";
import { DEFAULT_DURATION_MINUTES, sittingLabel, type ApiAppointment } from "./appointment";
import { DurationPicker, NoteField } from "./VisitNotes";

/** Staff-only extras for the new visit (information only). */
export interface FollowUpNotes {
  visit_note?: string;
  duration_minutes?: number;
}

interface FollowUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceAppointment: ApiAppointment | null;
  isSubmitting: boolean;
  /** plannedSittings: only for a treatment's next sitting (undefined = unchanged, 0 = clear). */
  onSubmit: (slotId: string, plannedSittings?: number, notes?: FollowUpNotes) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

export function FollowUpDialog({
  open,
  onOpenChange,
  sourceAppointment,
  isSubmitting,
  onSubmit,
}: FollowUpDialogProps) {
  const [date, setDate] = useState(today());
  const [slotId, setSlotId] = useState("");
  const { role } = usePermission();
  const isPatient = role === "patient";
  // "Sitting done": this books the treatment's next sitting (staff-only info).
  const isSitting = sourceAppointment?.done_type === "sitting";
  const initialPlanned = sourceAppointment?.chain?.planned_sittings ?? null;
  const [planned, setPlanned] = useState(initialPlanned ? String(initialPlanned) : "");
  const nextNo = (sourceAppointment?.sitting_no ?? 0) + 1;
  const plannedValue = planned.trim() === "" ? 0 : Math.max(0, Math.min(50, Math.round(Number(planned)) || 0));
  const plannedChanged = isSitting && plannedValue !== (initialPlanned ?? 0);

  const [visitNote, setVisitNote] = useState("");
  const [duration, setDuration] = useState<number>(DEFAULT_DURATION_MINUTES);
  const notes: FollowUpNotes = {
    ...(visitNote.trim() ? { visit_note: visitNote.trim() } : {}),
    ...(duration ? { duration_minutes: duration } : {}),
  };

  const doctorId = sourceAppointment?.doctor_id;

  // Patients don't have "doctors:view" (staff-only), so the authenticated
  // /doctors/{id}/slots endpoint would 403 for them — use the same
  // unauthenticated public endpoint BookAppointmentDialog uses instead.
  const { data: slots = [], isFetching } = useQuery({
    queryKey: ["doctors", doctorId, "slots", date, isPatient],
    queryFn: async () =>
      isPatient
        ? (await publicBookingService.listSlots(doctorId as string, date)).data.slots
        : (await doctorService.listSlots(doctorId as string, date)).data.slots,
    enabled: open && Boolean(doctorId) && Boolean(date),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm sm:has-[[data-quick-add=open]]:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isSitting ? `Book next sitting (Sitting ${nextNo})` : "Book Next Appointment"}</DialogTitle>
          <DialogDescription>
            With {sourceAppointment?.doctor?.full_name ?? "the same doctor"} for{" "}
            {sourceAppointment?.patient?.full_name ?? "this patient"}. It&rsquo;s confirmed right away and the
            patient gets a WhatsApp confirmation.
            {isSitting && " (Sitting numbers are only shown to staff.)"}
          </DialogDescription>
        </DialogHeader>

        {isSitting && (
          <div>
            <label htmlFor="followup-planned" className="mb-1.5 block text-sm font-medium">
              Total sittings (estimate, optional)
            </label>
            <Input
              id="followup-planned"
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              placeholder="e.g. 5"
              value={planned}
              onChange={(e) => setPlanned(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Shown as &ldquo;{sittingLabel({ sitting_no: nextNo, chain_root_id: "x", chain: plannedValue ? { planned_sittings: plannedValue } as never : null }) ?? `Sitting ${nextNo}`}&rdquo;. You can change it any time.
            </p>
          </div>
        )}

        <div>
          <label htmlFor="followup-date" className="mb-1.5 block text-sm font-medium">
            Date
          </label>
          <Input
            id="followup-date"
            type="date"
            min={today()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setSlotId("");
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Available Slots</label>
          {isFetching && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading slots…
            </div>
          )}
          {!isFetching && slots.length === 0 && (
            <p className="text-sm text-muted-foreground">No open slots for this date.</p>
          )}
          {!isFetching && slots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSlotId(slot.id)}
                  className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    slotId === slot.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input hover:bg-accent"
                  }`}
                >
                  {formatTime12(slot.start_time)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Staff-only extras - patients never see these. */}
        {!isPatient && (
          <div className="space-y-4">
            <DurationPicker id="followup-duration" value={duration} onChange={setDuration} disabled={isSubmitting} />
            <NoteField
              id="followup-note"
              label="Notes for next visit"
              value={visitNote}
              onChange={setVisitNote}
              disabled={isSubmitting}
              placeholder="e.g. Canal filling and crown measurement"
            />
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {isSitting ? "Book later" : "Cancel"}
          </Button>
          <Button disabled={!slotId || isSubmitting} onClick={() => onSubmit(slotId, plannedChanged ? plannedValue : undefined, isPatient ? undefined : notes)}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSitting ? "Confirm next sitting" : "Confirm Next Appointment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
