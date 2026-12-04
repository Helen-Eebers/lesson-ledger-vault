import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ExternalLink, FileText, FolderOpen, Link2, Plus, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resourcesQuery, must, type Resource } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
const description = "Tagged Google Drive worksheets and private PDFs ready for your next lesson.";
export const Route = createFileRoute("/_authenticated/vault")({
  validateSearch: (s: Record<string, unknown>) => ({ tag: typeof s['tag'] === 'string' ? s['tag'] : '', q: typeof s['q'] === 'string' ? s['q'] : '' }),
  head: () => ({ meta: [{ title: "Resource vault — TutorFlow" }, { name: "description", content: description }, { property: "og:title", content: "Resource vault — TutorFlow" }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(resourcesQuery),
  component: VaultPage,
});
function VaultPage() {
  const qc = useQueryClient();
  const { data: resources } = useSuspenseQuery(resourcesQuery);
  const { q, tag } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<"link" | "pdf">("link");
  const [file, setFile] = useState<File | null>(null);
  const tags = [...new Set(resources.flatMap((r) => r.tags))].sort();
  const filtered = resources.filter((r) => (!tag || r.tags.includes(tag)) && `${r.title} ${r.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const values = new FormData(form);
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Please sign in again");
      let url = String(values.get("url") ?? "");
      let path: string | null = null;
      if (mode === "pdf") {
        if (!file || file.type !== "application/pdf") throw new Error("Choose a PDF worksheet");
        if (file.size > 25 * 1024 * 1024) throw new Error("PDFs must be under 25 MB");
        path = `${data.user.id}/${crypto.randomUUID()}.pdf`;
        const upload = await supabase.storage.from("worksheets").upload(path, file, { contentType: "application/pdf" });
        if (upload.error) throw new Error(upload.error.message);
        url = `storage:${path}`;
      } else {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:") throw new Error("Use a secure https link");
      }
      const result = await supabase.from("resources").insert({ title: String(values.get("title") ?? "").trim(), url, tags: [...new Set(String(values.get("tags") ?? "").split(',').map((t) => t.trim()).filter(Boolean))] });
      if (result.error && path) await supabase.storage.from("worksheets").remove([path]);
      must(result);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["resources"] }); setAdding(false); setFile(null); toast.success("Worksheet added"); },
    onError: (e) => toast.error(e.message),
  });
  async function open(resource: Resource) {
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      let url = resource.url;
      if (url.startsWith("storage:")) {
        const { data, error } = await supabase.storage.from("worksheets").createSignedUrl(url.slice(8), 300);
        if (error || !data) throw new Error("Couldn't open this PDF");
        url = data.signedUrl;
      }
      if (popup) popup.location.href = url;
      else throw new Error("Allow pop-ups to open worksheets");
      const result = await supabase.from("resources").update({ last_opened_at: new Date().toISOString() }).eq("id", resource.id);
      if (result.error) toast.error("Worksheet opened, but recent order couldn't be saved");
      qc.invalidateQueries({ queryKey: ["resources"] });
    } catch (error) { popup?.close(); toast.error(error instanceof Error ? error.message : "Couldn't open worksheet"); }
  }
  const remove = useMutation({
    mutationFn: async (r: Resource) => { if (r.url.startsWith("storage:")) { const result = await supabase.storage.from("worksheets").remove([r.url.slice(8)]); if (result.error) throw new Error(result.error.message); } must(await supabase.from("resources").delete().eq("id", r.id)); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["resources"] }); toast.success("Worksheet removed"); },
    onError: (e) => toast.error(e.message),
  });
  return <div><div className="page-heading"><div><p className="eyebrow">WORKSHEETS</p><h1>Resource vault</h1></div><Button size="sm" onClick={() => setAdding(true)}><Plus /> Add resource</Button></div><div className="relative mt-6"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="h-10 pl-9" aria-label="Search worksheets" placeholder="Find a worksheet…" value={q} onChange={(e) => navigate({ search: (prev) => ({ ...prev, q: e.target.value }), replace: true })} /></div><div className="my-4 flex flex-wrap gap-2"><Button size="sm" variant={!tag ? "default" : "secondary"} onClick={() => navigate({ search: (prev) => ({ ...prev, tag: '' }) })}>All resources</Button>{tags.map((t) => <Button key={t} size="sm" variant={tag === t ? "default" : "secondary"} onClick={() => navigate({ search: (prev) => ({ ...prev, tag: t }) })}>{t}</Button>)}</div>{filtered.length === 0 ? <div className="empty-state"><FolderOpen /><h3>{resources.length ? "No matching worksheets" : "Your worksheets belong here"}</h3><p>{resources.length ? "Try another tag or search." : "Add a Google Drive link or a PDF worksheet."}</p>{!resources.length && <Button variant="outline" size="sm" onClick={() => setAdding(true)}><Plus /> Add your first worksheet</Button>}</div> : <ul className="grid gap-3 sm:grid-cols-2">{filtered.map((r) => <li key={r.id} className="resource-item"><Button variant="ghost" className="h-auto w-full items-start justify-start whitespace-normal p-0 text-left hover:bg-transparent" onClick={() => open(r)} aria-label={`Open ${r.title}`}><span className="resource-icon">{r.url.startsWith('storage:') ? <FileText /> : <Link2 />}</span><div className="min-w-0 flex-1"><h2 className="break-words text-sm font-medium">{r.title}</h2><span className="text-xs text-muted-foreground">{r.url.startsWith('storage:') ? "PDF worksheet" : r.url.includes('drive.google.com') || r.url.includes('docs.google.com') ? "Google Drive" : "Worksheet link"}</span></div><ExternalLink className="mt-1 text-muted-foreground" /></Button><div className="mt-4 flex items-center justify-between gap-2"><div className="flex min-w-0 flex-wrap gap-1">{r.tags.map((t) => <span key={t} className="resource-tag">{t}</span>)}</div><Button variant="ghost" size="icon" className="size-7 shrink-0 text-muted-foreground" title="Remove worksheet" aria-label={`Remove ${r.title}`} onClick={() => { if (window.confirm(`Remove “${r.title}”?`)) remove.mutate(r); }} disabled={remove.isPending}><Trash2 /></Button></div></li>)}</ul>}
    <Dialog open={adding} onOpenChange={setAdding}><DialogContent><DialogHeader><DialogTitle>Add a worksheet</DialogTitle><DialogDescription>Save a link or upload a private PDF.</DialogDescription></DialogHeader><div className="flex gap-2"><Button size="sm" variant={mode === 'link' ? 'default' : 'outline'} onClick={() => setMode('link')}><Link2 /> Drive / web link</Button><Button size="sm" variant={mode === 'pdf' ? 'default' : 'outline'} onClick={() => setMode('pdf')}><Upload /> Upload PDF</Button></div><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(e.currentTarget); }}><div className="space-y-2"><Label htmlFor="resource-title">Worksheet title</Label><Input id="resource-title" name="title" required /></div>{mode === 'link' ? <div className="space-y-2"><Label htmlFor="resource-url">Google Drive or worksheet URL</Label><Input id="resource-url" name="url" type="url" required placeholder="https://drive.google.com/…" /></div> : <div className="space-y-2"><Label htmlFor="resource-file">PDF worksheet (up to 25 MB)</Label><Input id="resource-file" type="file" accept="application/pdf" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>}<div className="space-y-2"><Label htmlFor="resource-tags">Tags, separated by commas</Label><Input id="resource-tags" name="tags" placeholder="Year 10, Algebra, Revision" /></div><Button className="w-full" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save worksheet"}</Button></form></DialogContent></Dialog></div>;
}
