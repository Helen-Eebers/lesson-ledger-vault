import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatAUD } from "@/lib/billing";
import { must, studentsQuery, type Student } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/students")({
  head: () => ({ meta: [{ title: "Students — TutorFlow" }, { name: "description", content: "Student and parent roster." }, { property: "og:title", content: "Students — TutorFlow" }, { property: "og:description", content: "Student and parent roster." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: StudentsPage,
});

type Draft = Omit<Student, "id" | "user_id" | "created_at"> & { id?: string };
const empty: Draft = { name: "", year_level: "", subject: "", parent_name: "", parent_email: "", parent_phone: "", hourly_rate: 70, default_minutes: 60, notes: "", active: true };

function StudentsPage() {
  const qc = useQueryClient();
  const students = useQuery(studentsQuery);
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const { id, ...row } = d;
      const payload = { ...row, hourly_rate: Number(row.hourly_rate), default_minutes: Number(row.default_minutes) };
      return id
        ? must(await supabase.from("students").update(payload).eq("id", id))
        : must(await supabase.from("students").insert(payload));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["students"] });
      setDraft(null);
      toast.success("Saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const set = (k: keyof Draft, v: string | number | boolean) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Students</h1>
        <Button size="sm" onClick={() => setDraft({ ...empty })}><Plus className="size-4" /> Add student</Button>
      </div>
      <ul className="mt-4 divide-y rounded-lg border bg-card">
        {(students.data ?? []).length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">{students.isLoading ? "Loading…" : "No students yet."}</li>}
        {(students.data ?? []).map((s) => (
          <li key={s.id}>
            <button onClick={() => setDraft({ ...s })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 text-left hover:bg-secondary/60">
              <div className="min-w-0">
                <div className="flex items-center gap-2 truncate font-medium">
                  {s.name}
                  {!s.active && <span className="rounded bg-secondary px-1.5 text-[10px] font-normal text-muted-foreground">Inactive</span>}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {[s.year_level, s.subject].filter(Boolean).join(" · ")}
                  {s.parent_name ? ` — ${s.parent_name}` : ""}
                </div>
              </div>
              <span className="font-mono text-xs">{formatAUD(Number(s.hourly_rate))}/h</span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{draft?.id ? "Edit student" : "New student"}</DialogTitle></DialogHeader>
          {draft && (
            <form onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }} className="space-y-3">
              <Field label="Student name"><Input required value={draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Year level"><Input placeholder="Year 10" value={draft.year_level ?? ""} onChange={(e) => set("year_level", e.target.value)} /></Field>
                <Field label="Subject"><Input placeholder="Maths Methods" value={draft.subject ?? ""} onChange={(e) => set("subject", e.target.value)} /></Field>
                <Field label="Hourly rate (AUD)"><Input type="number" min={0} step="0.01" required value={draft.hourly_rate} onChange={(e) => set("hourly_rate", e.target.value)} /></Field>
                <Field label="Lesson length (min)"><Input type="number" min={5} step={5} required value={draft.default_minutes} onChange={(e) => set("default_minutes", e.target.value)} /></Field>
              </div>
              <Field label="Parent name"><Input value={draft.parent_name ?? ""} onChange={(e) => set("parent_name", e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Parent email"><Input type="email" value={draft.parent_email ?? ""} onChange={(e) => set("parent_email", e.target.value)} /></Field>
                <Field label="Parent mobile"><Input type="tel" placeholder="04xx xxx xxx" value={draft.parent_phone ?? ""} onChange={(e) => set("parent_phone", e.target.value)} /></Field>
              </div>
              <Field label="Notes"><Textarea rows={2} value={draft.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
              <label className="flex items-center justify-between text-sm">Active <Switch checked={draft.active} onCheckedChange={(v) => set("active", v)} /></label>
              <Button type="submit" className="w-full" disabled={save.isPending}>Save</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
