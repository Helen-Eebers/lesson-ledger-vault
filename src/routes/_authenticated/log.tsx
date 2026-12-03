import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trash2, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lessonAmount, formatAUD, STATUS_LABEL, type LessonStatus } from "@/lib/billing";
import { lessonsQuery, must, studentsQuery, type Student } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/log")({
  head: () => ({ meta: [{ title: "Log lessons — TutorFlow" }, { name: "description", content: "One-tap lesson logging." }, { property: "og:title", content: "Log lessons — TutorFlow" }, { property: "og:description", content: "One-tap lesson logging." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: LogPage,
});

export const statusStyle: Record<LessonStatus, string> = {
  completed: "bg-success-soft text-success",
  no_show: "bg-warning-soft text-warning",
  cancelled: "bg-secondary text-muted-foreground line-through",
};

function LogPage() {
  const qc = useQueryClient();
  const students = useQuery(studentsQuery);
  const lessons = useQuery(lessonsQuery);
  const active = (students.data ?? []).filter((s) => s.active);
  const byId = new Map((students.data ?? []).map((s) => [s.id, s]));

  const log = useMutation({
    mutationFn: async ({ s, status }: { s: Student; status: LessonStatus }) => {
      const rate = Number(s.hourly_rate);
      return must(
        await supabase
          .from("lessons")
          .insert({ student_id: s.id, status, rate, duration_minutes: s.default_minutes, amount: lessonAmount(status, rate, s.default_minutes) })
          .select()
          .single(),
      );
    },
    onSuccess: (row, { s, status }) => {
      qc.invalidateQueries({ queryKey: ["lessons"] });
      toast.success(`${s.name} · ${STATUS_LABEL[status]}`, {
        description: formatAUD(Number(row.amount)),
        action: { label: "Undo", onClick: () => remove.mutate(row.id) },
      });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => must(await supabase.from("lessons").delete().eq("id", id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lessons"] }),
  });

  const recent = (lessons.data ?? []).slice(0, 15);

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Log a lesson</h1>
      <p className="text-sm text-muted-foreground">Tap once when the lesson ends. Rate and length come from the roster.</p>

      {students.isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading…</p>
      ) : active.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed p-6 text-center text-sm">
          No students yet. <Link to="/students" className="font-medium underline underline-offset-4">Add your first student</Link>
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {active.map((s) => (
            <li key={s.id} className="rounded-lg border bg-card p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{s.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {s.default_minutes}m · {formatAUD(Number(s.hourly_rate))}/h
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <button disabled={log.isPending} onClick={() => log.mutate({ s, status: "completed" })} className="flex h-11 items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground active:scale-[0.98] disabled:opacity-60">
                  <Check className="size-4" /> Done
                </button>
                <button disabled={log.isPending} onClick={() => log.mutate({ s, status: "no_show" })} className="flex h-11 items-center justify-center gap-1.5 rounded-md border border-warning/40 bg-warning-soft text-sm font-medium text-warning active:scale-[0.98] disabled:opacity-60" aria-label="Student No-Show (Billable)">
                  <UserX className="size-4" /> No-show
                </button>
                <button disabled={log.isPending} onClick={() => log.mutate({ s, status: "cancelled" })} className="flex h-11 items-center justify-center gap-1.5 rounded-md border text-sm font-medium text-muted-foreground active:scale-[0.98] disabled:opacity-60">
                  <X className="size-4" /> Cancelled
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent</h2>
      {recent.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nothing logged yet.</p>
      ) : (
        <ul className="mt-2 divide-y rounded-lg border bg-card">
          {recent.map((l) => (
            <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="truncate font-medium">{byId.get(l.student_id)?.name ?? "—"}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className={`rounded px-1.5 py-0.5 ${statusStyle[l.status as LessonStatus]}`}>{STATUS_LABEL[l.status as LessonStatus]}</span>
                  {new Date(l.lesson_date).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}
                  {l.invoice_id && <span>· invoiced</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">{formatAUD(Number(l.amount))}</span>
                {!l.invoice_id && (
                  <button onClick={() => remove.mutate(l.id)} className="rounded p-1 text-muted-foreground hover:bg-secondary" aria-label="Delete lesson">
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
