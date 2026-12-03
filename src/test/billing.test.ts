import { describe, expect, it } from "vitest";
import { invoiceTotal, lessonAmount, nextInvoiceNumber } from "@/lib/billing";

describe("billing rules", () => {
  it("bills a completed lesson at the hourly rate pro-rata", () => {
    expect(lessonAmount("completed", 80, 90)).toBe(120);
  });
  it("bills a student no-show like a completed lesson", () => {
    expect(lessonAmount("no_show", 70, 60)).toBe(70);
  });
  it("does not bill a cancelled lesson", () => {
    expect(lessonAmount("cancelled", 70, 60)).toBe(0);
  });
  it("invoice total skips cancelled lessons", () => {
    expect(
      invoiceTotal([
        { amount: 70, status: "completed" },
        { amount: 70, status: "no_show" },
        { amount: 70, status: "cancelled" },
      ]),
    ).toBe(140);
  });
  it("numbers invoices sequentially", () => {
    expect(nextInvoiceNumber(["INV-0001", "INV-0007"])).toBe("INV-0008");
    expect(nextInvoiceNumber([])).toBe("INV-0001");
  });
});
