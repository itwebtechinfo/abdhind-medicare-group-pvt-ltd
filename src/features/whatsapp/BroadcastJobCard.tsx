"use client";

import { formatDisplayDateTime12, formatEpochDateTime12, formatEpochTime12 } from "@/src/lib/time";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Play, Square } from "lucide-react";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent } from "@/src/components/ui/card";
import { ConfirmDialog } from "@/src/components/ui/confirm-dialog";
import { toast } from "@/src/lib/toast";
import type { NormalizedApiError } from "@/src/types/api";
import { whatsappService, type ApiBroadcastJob } from "./whatsapp";
import { POLL_INTERVALS } from "@/src/lib/polling";

/** Renders at most this many recipients — the full list can be thousands. */
const RECIPIENT_PREVIEW_LIMIT = 200;

const STATUS_VARIANT = {
  scheduled: "secondary",
  pending: "secondary",
  running: "warning",
  paused: "destructive",
  completed: "success",
} as const;

function pauseText(job: ApiBroadcastJob): string {
  switch (job.pause_kind) {
    case "daily_cap":
      return `Today's limit${job.daily_cap ? ` (${job.daily_cap})` : ""} is used up. Continues by itself the next day after 11 AM.`;
    case "failure_rate":
      return `Too many messages failed (${job.pause_reason}). Check the failed numbers below before resuming.`;
    case "quality":
      return `The WhatsApp number's quality is not Green (${job.pause_reason}). Resume only once it is Green again.`;
    default:
      return job.pause_reason ?? "Paused.";
  }
}

interface BroadcastJobCardProps {
  jobId: string;
}

export function BroadcastJobCard({ jobId }: BroadcastJobCardProps) {
  const { data } = useQuery({
    queryKey: ["whatsapp", "broadcast", jobId],
    queryFn: () => whatsappService.getBroadcastJob(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.data.job.status;
      if (status === "completed") return false;
      // A "scheduled" job can be due days out — nothing changes until then,
      // so polling like an in-flight send would just be noise. Same for a
      // paused one: it waits for tomorrow or for a person.
      return status === "scheduled" || status === "paused" ? POLL_INTERVALS.broadcastScheduled : POLL_INTERVALS.broadcastSending;
    },
  });

  const job = data?.data.job;

  const queryClient = useQueryClient();
  // Kept while the dialog closes, so its text doesn't flip mid-animation.
  const [action, setAction] = useState<"stop" | "resume">("stop");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const askToConfirm = (next: "stop" | "resume") => {
    setAction(next);
    setConfirmOpen(true);
  };
  const actionMutation = useMutation({
    mutationFn: async () =>
      (await (action === "stop" ? whatsappService.stopBroadcast(jobId) : whatsappService.resumeBroadcast(jobId))).msg,
    onSuccess: (msg) => toast.success(msg),
    onError: (err: NormalizedApiError) => toast.error(err.error, err.msg),
    // Also after an error: the job had probably moved on (finished, resumed elsewhere).
    onSettled: () => {
      setConfirmOpen(false);
      return queryClient.invalidateQueries({ queryKey: ["whatsapp", "broadcast", jobId], exact: true });
    },
  });

  // Fetched once, on demand — kept out of the status poll above (heavy + PII).
  const [showRecipients, setShowRecipients] = useState(false);
  const { data: recipients, isLoading: recipientsLoading, isError: recipientsError } = useQuery({
    queryKey: ["whatsapp", "broadcast", jobId, "recipients"],
    queryFn: async () =>
      (await whatsappService.getBroadcastJob(jobId, { includeRecipients: true })).data.job.resolved_recipients ?? [],
    enabled: showRecipients,
    staleTime: Infinity,
  });

  if (!job) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading job status…
        </CardContent>
      </Card>
    );
  }

  const pct = job.total > 0 ? Math.round((job.processed / job.total) * 100) : 0;
  const remaining = job.total - job.processed;
  const sending = job.status === "pending" || job.status === "running";
  const stopping = sending && job.stop_reason !== null;
  // A job waiting for its next day would start again by itself, so it can be stopped too.
  const canStop = sending || job.status === "scheduled" || (job.status === "paused" && job.pause_kind === "daily_cap");

  return (
    <Card>
      <CardContent className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">{job.template_name}</p>
            <p className="text-xs text-muted-foreground">
              by {job.created_by.name} · {formatDisplayDateTime12(job.created_at)}
            </p>
          </div>
          <Badge variant={STATUS_VARIANT[job.status]}>{stopping ? "stopping…" : job.status}</Badge>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">
          {job.processed} / {job.total} processed · {job.sent_count} sent · {job.failed_count} failed
          {job.skipped_count > 0 && <> · {job.skipped_count} skipped</>}
          {job.repeat_skipped_count > 0 && <> ({job.repeat_skipped_count} already got this message)</>}
        </p>
        {job.status === "paused" && (
          <p className="rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-300">{pauseText(job)}</p>
        )}
        {(canStop || job.status === "paused") && (
          <div className="flex gap-2">
            {job.status === "paused" && (
              <Button type="button" size="sm" variant="outline" onClick={() => askToConfirm("resume")}>
                <Play className="mr-1.5 h-3.5 w-3.5" /> Resume
              </Button>
            )}
            {canStop && (
              <Button type="button" size="sm" variant="destructive" disabled={stopping} onClick={() => askToConfirm("stop")}>
                <Square className="mr-1.5 h-3.5 w-3.5" /> Stop
              </Button>
            )}
          </div>
        )}
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={action === "resume" ? "Resume this broadcast?" : "Stop this broadcast?"}
          description={
            action === "resume"
              ? `Sending starts now to the remaining ${remaining} patient(s), up to today's limit. Messages can't be taken back.`
              : `The remaining ${remaining} patient(s) won't get the message until someone resumes it. Messages already sent can't be taken back.`
          }
          confirmLabel={action === "resume" ? "Resume" : "Stop"}
          variant={action === "resume" ? "default" : "destructive"}
          isLoading={actionMutation.isPending}
          onConfirm={() => actionMutation.mutate()}
        />
        {job.status === "scheduled" && job.scheduled_at && (
          <p className="text-[11px] text-muted-foreground">
            Scheduled for {formatEpochDateTime12(job.scheduled_at)}
          </p>
        )}
        {(job.started_at || job.completed_at) && (
          <p className="text-[11px] text-muted-foreground">
            {job.started_at && <>Started {formatEpochTime12(job.started_at)}</>}
            {job.started_at && job.completed_at && " · "}
            {job.completed_at && <>Completed {formatEpochTime12(job.completed_at)}</>}
          </p>
        )}

        {(job.variables.length > 0 || job.header_variables.length > 0 || job.button_variables.length > 0) && (
          <p className="text-[11px] text-muted-foreground">
            {job.variables.length > 0 && <>Body: {job.variables.join(", ")}</>}
            {job.header_variables.length > 0 && <> · Header: {job.header_variables.join(", ")}</>}
            {job.button_variables.length > 0 && <> · Button: {job.button_variables.join(", ")}</>}
          </p>
        )}

        <div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => setShowRecipients((v) => !v)}
          >
            {showRecipients ? "Hide recipients" : `Show recipients (${job.total})`}
          </Button>
          {showRecipients && (
            <div className="mt-1 max-h-32 overflow-y-auto rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
              {recipientsLoading && <p>Loading…</p>}
              {recipientsError && <p className="text-destructive">Couldn&apos;t load recipients.</p>}
              {recipients?.slice(0, RECIPIENT_PREVIEW_LIMIT).map((r, i) => (
                <p key={`${r.phone}-${i}`}>
                  {r.phone}
                  {r.variables.length > 0 && <> — {r.variables.join(", ")}</>}
                </p>
              ))}
              {recipients && recipients.length > RECIPIENT_PREVIEW_LIMIT && (
                <p className="mt-1 italic">…and {recipients.length - RECIPIENT_PREVIEW_LIMIT} more</p>
              )}
              {recipients && recipients.length === 0 && <p>No recipient list stored for this job.</p>}
            </div>
          )}
        </div>

        {job.failures.length > 0 && (
          <div className="max-h-24 overflow-y-auto rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
            {job.failures.map((f, i) => (
              <p key={i}>
                {f.phone} — {f.reason}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
