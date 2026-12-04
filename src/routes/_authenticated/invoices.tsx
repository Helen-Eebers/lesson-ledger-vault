import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Copy, ExternalLink, FileText, Mail, Printer, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invoicesQuery, lessonsQuery, settingsQuery, studentsQuery, must, type Invoice } from "@/lib/data";
import { formatAUD, STATUS_LABEL, type LessonStatus } from "@/lib/billing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const description = "Create AUD invoices from unbilled lessons and share your Stripe payment links.";
export const Route = createFileRoute("/_authenticated/invoices")({
  head: () => ({ meta: [{ title: "Invoices — TutorFlow" }, { name: "description", content: description }, { property: "og:title", content: "Invoices — TutorFlow" }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(invoicesQuery), context.queryClient.ensureQueryData(lessonsQuery), context.queryClient.ensureQueryData(studentsQuery), context.queryClient.ensureQueryData(settingsQuery)]),
  component: InvoicesPage,
});

function InvoicesPage() {
  const qc = useQueryClient();
  const { data: invoices } = useSuspenseQuery(invoicesQuery);
  const { data: lessons } = useSuspenseQuery(lessonsQuery);
  const { data: students } = useSuspenseQuery(studentsQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [createFor, setCreateFor] = useState<string | null>(null);
  const [paymentLink, setPaymentLink] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const byId = new Map(students.map((s) => [s.id, s]));
  const pending = students.map((s) => ({ student: s, rows: lessons.filter((l) => l.student_id === s.id && !l.invoice_id && l.status !== "cancelled") })).filter((s) => s.rows.length > 0);
  const unbilled = pending.reduce((n, p) => n + p.rows.reduce((sum, l) => sum + l.amount, 0), 0);
  const unpaid = invoices.filter((i) => i.status === "unpaid").reduce((sum, i) => sum + i.total, 0);

  const create = useMutation({
    mutationFn: async () => {
      if (!createFor) throw new Error("Choose a student");
      const id = must(await supabase.rpc("generate_invoice", { p_student_id: createFor, p_payment_link: paymentLink, p_due_on: dueOn }));
      return must(await supabase.from("invoices").select("*").eq("id", id).single());
    },
    onSuccess: (invoice) => { setCreateFor(null); setSelected(invoice); qc.invalidateQueries({ queryKey: ["invoices"] }); qc.invalidateQueries({ queryKey: ["lessons"] }); toast.success("Invoice created"); },
    onError: (e) => toast.error(e.message),
  });
  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => must(await supabase.from("invoices").update({ status }).eq("id", id).select().single()),
    onSuccess: (row) => { setSelected(row); qc.invalidateQueries({ queryKey: ["invoices"] }); toast.success(row.status === "paid" ? "Marked as paid" : "Marked as unpaid"); },
    onError: (e) => toast.error(e.message),
  });
  const saveSettings = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const values = new FormData(form);
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Please sign in again");
      return must(await supabase.from("tutor_settings").upsert({ user_id: data.user.id, business_name: String(values.get("business_name") ?? ""), abn: String(values.get("abn") ?? ""), default_payment_link: String(values.get("default_payment_link") ?? "") }));
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); setSettingsOpen(false); toast.success("Invoice details saved"); },
    onError: (e) => toast.error(e.message),
  });
  function invoiceText(invoice: Invoice) {
    const student = byId.get(invoice.student_id);
    const rows = lessons.filter((l) => l.invoice_id === invoice.id);
    return `${settings?.business_name || "Tutoring"}${settings?.abn ? ` · ABN ${settings.abn}` : ""}\n${invoice.number}\nStudent: ${student?.name ?? ""}\nTo: ${student?.parent_name || student?.name || ""}\n\n${rows.map((l) => `${new Date(l.lesson_date).toLocaleDateString("en-AU")} · ${l.duration_minutes} min · ${STATUS_LABEL[l.status as LessonStatus]} · ${formatAUD(l.amount)}`).join("\n")}\n\nTotal: ${formatAUD(invoice.total)} AUD\nDue: ${new Date(invoice.due_on + "T12:00:00").toLocaleDateString("en-AU")}\n${invoice.payment_link ? `Pay securely: ${invoice.payment_link}` : ""}`;
  }
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">BILLING</p><h1>Invoices</h1></div><Button variant="outline" size="icon" title="Invoice settings" aria-label="Invoice settings" onClick={() => setSettingsOpen(true)}><Settings2 /></Button></div>
      <div className="metrics-row"><div><span>Ready to invoice</span><strong>{formatAUD(unbilled)}</strong></div><div><span>Awaiting payment</span><strong>{formatAUD(unpaid)}</strong></div><div><span>Paid</span><strong>{formatAUD(invoices.filter((i) => i.status === "paid").reduce((n, i) => n + i.total, 0))}</strong></div></div>
      <div className="section-title"><h2>Unbilled lessons</h2><span>{pending.reduce((n, p) => n + p.rows.length, 0)}</span></div>
      {pending.length === 0 ? <div className="empty-state"><Check /><h3>All up to date</h3><p>No lessons waiting to be invoiced.</p></div> : <ul className="divide-y border-y">{pending.map(({ student, rows }) => <li key={student.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate font-medium">{student.name}</p><p className="text-xs text-muted-foreground">{rows.length} lesson{rows.length === 1 ? "" : "s"} · {formatAUD(rows.reduce((n, l) => n + l.amount, 0))}</p></div><Button size="sm" onClick={() => { setCreateFor(student.id); setPaymentLink(settings?.default_payment_link ?? ""); const d = new Date(); d.setDate(d.getDate() + 7); setDueOn(d.toLocaleDateString("en-CA")); }}><FileText /> Create invoice</Button></li>)}</ul>}
      <div className="section-title mt-8"><h2>Invoice history</h2><span>{invoices.length}</span></div>
      <ul className="divide-y border-y">{invoices.length === 0 && <li className="py-8 text-sm text-muted-foreground">No invoices yet.</li>}{invoices.map((i) => <li key={i.id}><Button variant="ghost" className="h-auto w-full justify-between rounded-none px-0 py-4" onClick={() => setSelected(i)}><div className="min-w-0 text-left"><p className="truncate font-medium">{byId.get(i.student_id)?.name}</p><p className="font-mono text-xs text-muted-foreground">{i.number}</p></div><div className="flex shrink-0 items-center gap-3"><span className="font-mono text-sm">{formatAUD(i.total)}</span><span className={i.status === "paid" ? "status-pill bg-success-soft text-success" : "status-pill bg-warning-soft text-warning"}>{i.status === "paid" ? "Paid" : "Unpaid"}</span></div></Button></li>)}</ul>
      <Dialog open={createFor !== null} onOpenChange={(open) => !open && setCreateFor(null)}><DialogContent><DialogHeader><DialogTitle>Invoice {byId.get(createFor ?? "")?.name}</DialogTitle><DialogDescription>Includes completed lessons and billable student no-shows.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}><div className="space-y-2"><Label htmlFor="payment-link">Stripe payment link</Label><Input id="payment-link" type="url" placeholder="https://buy.stripe.com/…" value={paymentLink} onChange={(e) => setPaymentLink(e.target.value)} pattern="https://(buy\.stripe\.com|checkout\.stripe\.com)/.*" /><p className="text-xs text-muted-foreground">Use a link for this invoice’s exact amount. Stripe payments are marked paid manually here.</p></div><div className="space-y-2"><Label htmlFor="due-date">Due date</Label><Input id="due-date" type="date" required value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></div><Button className="w-full" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create invoice"}</Button></form></DialogContent></Dialog>
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{selected?.number}</DialogTitle><DialogDescription>{selected ? byId.get(selected.student_id)?.name : "Invoice"}</DialogDescription></DialogHeader>{selected && <><div className="invoice-sheet"><p className="font-semibold">{settings?.business_name || "Tutoring"}</p>{settings?.abn && <p className="text-xs text-muted-foreground">ABN {settings.abn}</p>}<div className="my-5 grid grid-cols-2 gap-3 text-sm"><div><span className="text-xs text-muted-foreground">BILL TO</span><p>{byId.get(selected.student_id)?.parent_name || byId.get(selected.student_id)?.name}</p><p className="break-all text-xs text-muted-foreground">{byId.get(selected.student_id)?.parent_email}</p></div><div className="text-right"><span className="text-xs text-muted-foreground">DUE</span><p>{new Date(selected.due_on + "T12:00:00").toLocaleDateString("en-AU")}</p></div></div><div className="divide-y border-y">{lessons.filter((l) => l.invoice_id === selected.id).map((l) => <div key={l.id} className="flex justify-between gap-2 py-3 text-sm"><div><p>{new Date(l.lesson_date).toLocaleDateString("en-AU")} · {l.duration_minutes} min</p><p className="text-xs text-muted-foreground">{STATUS_LABEL[l.status as LessonStatus]} · {formatAUD(l.rate)}/h</p></div><span className="font-mono">{formatAUD(l.amount)}</span></div>)}</div><div className="flex justify-between py-4 font-semibold"><span>Total (AUD)</span><span className="font-mono">{formatAUD(selected.total)}</span></div>{selected.payment_link && <p className="break-all text-xs">Pay: {selected.payment_link}</p>}</div><div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(invoiceText(selected)); toast.success("Invoice copied"); } catch { toast.error("Copy unavailable in this browser"); } }}><Copy /> Copy invoice</Button><Button variant="outline" onClick={() => { window.location.href = `mailto:${encodeURIComponent(byId.get(selected.student_id)?.parent_email ?? "")}?subject=${encodeURIComponent(`${selected.number} — Tutoring`)}&body=${encodeURIComponent(invoiceText(selected))}`; }}><Mail /> Email parent</Button><Button variant="outline" onClick={() => window.print()}><Printer /> Print / PDF</Button>{selected.payment_link && <Button variant="outline" asChild><a href={selected.payment_link} target="_blank" rel="noopener noreferrer"><ExternalLink /> Payment link</a></Button>}<Button className="col-span-2" disabled={update.isPending} onClick={() => update.mutate({ id: selected.id, status: selected.status === "paid" ? "unpaid" : "paid" })}><Check /> {selected.status === "paid" ? "Mark unpaid" : "Mark as paid"}</Button></div></>}</DialogContent></Dialog>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}><DialogContent><DialogHeader><DialogTitle>Invoice settings</DialogTitle><DialogDescription>Your invoice business details and default payment link.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saveSettings.mutate(e.currentTarget); }}><div className="space-y-2"><Label htmlFor="business-name">Business name</Label><Input id="business-name" name="business_name" defaultValue={settings?.business_name ?? ""} /></div><div className="space-y-2"><Label htmlFor="abn">ABN (optional)</Label><Input id="abn" name="abn" defaultValue={settings?.abn ?? ""} /></div><div className="space-y-2"><Label htmlFor="default-payment-link">Default Stripe payment link</Label><Input id="default-payment-link" name="default_payment_link" type="url" pattern="https://(buy\.stripe\.com|checkout\.stripe\.com)/.*" defaultValue={settings?.default_payment_link ?? ""} /></div><Button className="w-full" disabled={saveSettings.isPending}>Save details</Button></form></DialogContent></Dialog>
    </div>
  );
}
