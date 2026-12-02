import { describe, expect, it } from "vitest";

import {
  SUPPLIERS,
  cutoffText,
  isArchived,
  lineTotal,
  nextDelivery,
  notePending,
  orderEmailSubject,
  productById,
  qtyText,
  requestState,
  supplierById,
  type OrderLine,
  type OrderRequest,
} from "./orders";

const line = (id: string, sentAt: string | null = null): OrderLine => ({
  id,
  requestId: "r1",
  storeId: "riverside",
  productId: "salmon",
  qtyEach: 1,
  qtyCtn: 0,
  sentAt,
  batchId: null,
  sentTotal: null,
});

const request = (note = "", noteOrderedAt: string | null = null): OrderRequest => ({
  id: "r1",
  storeId: "riverside",
  submittedAt: "2026-11-23T08:00",
  submittedBy: "Kai",
  note,
  noteOrderedAt,
});

describe("catalogue maths", () => {
  it("prices by the each and by the carton", () => {
    expect(productById("prawn")?.priceCtn).toBe(225);
    expect(lineTotal({ productId: "salmon", qtyEach: 2, qtyCtn: 0 })).toBe(63);
    expect(lineTotal({ productId: "prawn", qtyEach: 2, qtyCtn: 1 })).toBe(272.8);
  });

  it("returns zero for a product that isn't in the catalogue", () => {
    expect(lineTotal({ productId: "gone", qtyEach: 5, qtyCtn: 1 })).toBe(0);
  });

  it("describes a quantity in the supplier's units", () => {
    expect(qtyText({ productId: "salmon", qtyEach: 2, qtyCtn: 1 })).toBe("2 × kg + 1 ctn");
    expect(qtyText({ productId: "salmon", qtyEach: 0, qtyCtn: 2 })).toBe("2 ctn");
  });
});

describe("what still needs action", () => {
  it("treats a note as pending until head office deals with it", () => {
    expect(notePending(request("Add 2 kg wasabi"))).toBe(true);
    expect(notePending(request("Add 2 kg wasabi", "2026-11-23T09:00"))).toBe(false);
    expect(notePending(request("   "))).toBe(false);
  });

  it("is none, partial or full across the lines", () => {
    expect(requestState(request(), [])).toBe("none");
    expect(requestState(request(), [line("a"), line("b")])).toBe("none");
    expect(requestState(request(), [line("a", "2026-11-23"), line("b")])).toBe("partial");
    expect(requestState(request(), [line("a", "2026-11-23"), line("b", "2026-11-23")])).toBe("full");
  });

  it("counts a pending note as one more thing to action", () => {
    const bothSent = [line("a", "2026-11-23"), line("b", "2026-11-23")];
    expect(requestState(request("extra wasabi"), bothSent)).toBe("partial");
    expect(requestState(request("extra wasabi", "2026-11-24"), bothSent)).toBe("full");
    expect(requestState(request("extra wasabi"), [line("a", "2026-11-23")])).toBe("partial");
  });

  it("archives a request once any line has gone out", () => {
    expect(isArchived([line("a")])).toBe(false);
    expect(isArchived([line("a", "2026-11-23")])).toBe(true);
  });
});

describe("delivery calculation", () => {
  const harbour = supplierById("harbour"); // Mon, Wed, Fri · cutoff 14:00

  it("picks the next delivery day", () => {
    expect(nextDelivery(harbour, "2026-11-23", 0)).toBe("2026-11-25"); // Mon → Wed
  });

  it("keeps today's cutoff if it hasn't passed", () => {
    expect(nextDelivery(harbour, "2026-11-24", 13 * 60)).toBe("2026-11-25");
  });

  it("skips a delivery once the cutoff has passed", () => {
    expect(nextDelivery(harbour, "2026-11-24", 15 * 60)).toBe("2026-11-27");
  });

  it("explains the cutoff in the supplier's own terms", () => {
    expect(cutoffText(harbour)).toBe("Delivers Mon, Wed, Fri · order by 2pm the day before");
  });

  it("names the store and the delivery date in the email subject", () => {
    expect(orderEmailSubject("riverside", "2026-11-25")).toBe(
      "Order – Riverside store – delivery Wed 25 Nov",
    );
  });

  it("has unique supplier ids", () => {
    const ids = SUPPLIERS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
