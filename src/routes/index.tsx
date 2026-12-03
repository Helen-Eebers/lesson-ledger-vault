import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, FolderOpen, Users, Zap } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TutorFlow — run your tutoring business from your phone" },
      { name: "description", content: "Student roster with hourly rates, one-tap lesson logging, invoices with Stripe payment links and a worksheet vault for Australian tutors." },
      { property: "og:title", content: "TutorFlow" },
      { property: "og:description", content: "Log a lesson in one tap. Invoice parents in AUD with a payment link." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Users, title: "Roster", body: "Students, parents and hourly rates in one list." },
  { icon: Zap, title: "One-tap logger", body: "Completed, Student No-Show (Billable) or Cancelled." },
  { icon: FileText, title: "Invoices", body: "Bundle unbilled lessons into an AUD invoice with a Stripe link." },
  { icon: FolderOpen, title: "Resource vault", body: "Tag Drive links and PDFs. Open any worksheet in two taps." },
];

function Index() {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-6 place-items-center rounded bg-primary text-xs font-bold text-primary-foreground">T</span>
          TutorFlow
        </span>
        <Link to="/auth" className="text-sm font-medium text-muted-foreground hover:text-foreground">Sign in</Link>
      </header>
      <section className="pt-16 sm:pt-24">
        <p className="font-mono text-xs uppercase tracking-widest text-brand">For independent tutors · AUD</p>
        <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          Log the lesson.<br />Send the invoice.<br />Get back to teaching.
        </h1>
        <p className="mt-5 max-w-md text-base text-muted-foreground">
          Built for the five minutes between sessions: mark a lesson done with one tap, bill no-shows, and send parents a payment link.
        </p>
        <Link to="/log" className="mt-8 inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Open TutorFlow
        </Link>
      </section>
      <section className="mt-16 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2">
        {features.map((f) => (
          <div key={f.title} className="bg-card p-5">
            <f.icon className="size-4 text-brand" />
            <h2 className="mt-3 text-sm font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
