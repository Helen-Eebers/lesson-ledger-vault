import { createFileRoute, redirect } from "@tanstack/react-router";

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
  ssr: false,
  beforeLoad: () => { throw redirect({ to: "/log" }); },
});
