export type LessonStatus = "completed" | "no_show" | "cancelled";

export const STATUS_LABEL: Record<LessonStatus, string> = {
  completed: "Completed",
  no_show: "Student No-Show (Billable)",
  cancelled: "Cancelled",
};

/** Completed and no-show lessons are billed pro-rata at the hourly rate; cancelled lessons are free. */
export function lessonAmount(status: LessonStatus, hourlyRate: number, minutes: number): number {
  if (status === "cancelled") return 0;
  return Math.round(hourlyRate * (minutes / 60) * 100) / 100;
}

export function invoiceTotal(lessons: { amount: number; status: LessonStatus }[]): number {
  const cents = lessons
    .filter((l) => l.status !== "cancelled")
    .reduce((sum, l) => sum + Math.round(l.amount * 100), 0);
  return cents / 100;
}

const aud = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
export const formatAUD = (n: number) => aud.format(n);

export function nextInvoiceNumber(existing: string[]): string {
  const max = existing.reduce((m, n) => {
    const v = Number.parseInt(n.replace(/\D/g, ""), 10);
    return Number.isFinite(v) && v > m ? v : m;
  }, 0);
  return `INV-${String(max + 1).padStart(4, "0")}`;
}
