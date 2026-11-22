// Supplier ordering. A store picks quantities from one shared catalogue and
// sends them as one order (a "request"), optionally with a free-text note.
// Each line belongs to one supplier. Head office works a single queue: it
// reviews one store at a time, grouped by supplier, and orders each group —
// by email for suppliers that take email, or by marking it ordered for ones
// keyed in by hand. Once any line of a request has gone out, the request is
// archived: read-only, and no longer deletable.
//
// "Sending" in the demo only builds the email text and marks the lines as
// ordered — nothing leaves the browser. Supplier names, codes, products and
// prices are all invented.

import { addDays, nowMinutes, shortDate, todayISO, weekdayIndex, WEEKDAYS } from "./dates";
import { rng } from "./random";
import { STORES, storeName } from "./stores";

export type Supplier = {
  id: string;
  name: string;
  email: string;
  /** Email suppliers get the order emailed; Manual ones are keyed in by hand. */
  orderByEmail: boolean;
  /** 0 = Mon … 6 = Sun */
  deliveryDays: number[];
  /** Orders must be in by this hour the day before a delivery. */
  cutoffHour: number;
};

export const SUPPLIERS: Supplier[] = [
  { id: "harbour", name: "Harbour Seafood Co.", email: "orders@harbour-seafood.example", orderByEmail: true, deliveryDays: [0, 2, 4], cutoffHour: 14 },
  { id: "grain", name: "Golden Grain Rice", email: "sales@golden-grain.example", orderByEmail: true, deliveryDays: [1, 4], cutoffHour: 12 },
  { id: "leaf", name: "Fresh Leaf Produce", email: "orders@freshleaf.example", orderByEmail: false, deliveryDays: [0, 1, 2, 3, 4, 5], cutoffHour: 16 },
  { id: "pantry", name: "Pacific Pantry Wholesale", email: "orders@pacificpantry.example", orderByEmail: true, deliveryDays: [2], cutoffHour: 15 },
  { id: "pack", name: "PackRight Packaging", email: "hello@packright.example", orderByEmail: false, deliveryDays: [3], cutoffHour: 12 },
];

export function supplierById(id: string): Supplier {
  return SUPPLIERS.find((s) => s.id === id)!;
}

export type Product = {
  id: string;
  /** The supplier's own product code. */
  sku: string;
  name: string;
  supplierId: string;
  /** Unit name for the each/unit column, e.g. "bag" or "kg". */
  unit: string;
  priceEach: number;
  /** Items per carton; null when the product isn't sold by the carton. */
  ctnSize: number | null;
  priceCtn: number | null;
};

const P = (
  id: string,
  sku: string,
  name: string,
  supplierId: string,
  unit: string,
  priceEach: number,
  ctnSize: number | null = null,
  priceCtn: number | null = null,
): Product => ({ id, sku, name, supplierId, unit, priceEach, ctnSize, priceCtn });

export const PRODUCTS: Product[] = [
  P("salmon", "HS-1101", "Atlantic salmon fillet", "harbour", "kg", 31.5),
  P("tuna", "HS-1140", "Yellowfin tuna saku", "harbour", "kg", 44),
  P("prawn", "HS-2031", "Cooked prawns 31/40", "harbour", "kg", 23.9, 10, 225),
  P("crab", "HS-3007", "Crab stick (imitation)", "harbour", "pack", 6.2, 20, 115),
  P("rice", "GG-020", "Sushi rice, medium grain", "grain", "20 kg bag", 42),
  P("brownrice", "GG-110", "Brown rice", "grain", "10 kg bag", 29.5),
  P("vinegar", "PP-4412", "Seasoned rice vinegar", "pantry", "5 L", 17.8, 4, 66),
  P("nori", "PP-1050", "Nori sheets, full size", "pantry", "pack of 100", 21, 10, 199),
  P("wasabi", "PP-2210", "Wasabi paste", "pantry", "tube", 4.1, 20, 74),
  P("ginger", "PP-2235", "Pickled ginger", "pantry", "1 kg", 7.4, 10, 69),
  P("soy", "PP-3018", "Soy sauce", "pantry", "18 L", 58),
  P("mayo", "PP-3302", "Japanese mayonnaise", "pantry", "1 kg", 9.6, 10, 89),
  P("sesame", "PP-5120", "Toasted sesame seeds", "pantry", "1 kg", 11.2),
  P("avocado", "FL-AV20", "Avocado", "leaf", "each", 1.9, 20, 34),
  P("cucumber", "FL-CU01", "Lebanese cucumber", "leaf", "kg", 4.8),
  P("lettuce", "FL-IC12", "Iceberg lettuce", "leaf", "each", 2.6, 12, 27),
  P("carrot", "FL-CA01", "Carrot", "leaf", "kg", 1.9),
  P("box-s", "PR-SB50", "Sushi box, small", "pack", "sleeve of 50", 9.5, 10, 88),
  P("box-l", "PR-LB50", "Sushi box, large", "pack", "sleeve of 50", 13.5, 10, 126),
  P("chopsticks", "PR-CH100", "Wrapped chopsticks", "pack", "pack of 100", 5.2, 30, 145),
  P("soyfish", "PR-SF500", "Soy sauce fish 3 mL", "pack", "bag of 500", 18, 6, 99),
];

export function productById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/** One order a store sent: its lines, plus an optional free-text note. */
export type OrderRequest = {
  id: string;
  storeId: string;
  submittedAt: string;
  submittedBy: string;
  /** Free text for anything not in the catalogue; "" when there's none. */
  note: string;
  /** Set when head office has dealt with the note by hand. */
  noteOrderedAt: string | null;
};

export type OrderLine = {
  id: string;
  requestId: string;
  storeId: string;
  productId: string;
  qtyEach: number;
  qtyCtn: number;
  /** Set when head office orders it from the supplier. */
  sentAt: string | null;
  batchId: string | null;
  /** Prices frozen at send time, so later price edits don't change history. */
  sentTotal: number | null;
};

export type OrderBatch = {
  id: string;
  storeId: string;
  supplierId: string;
  sentAt: string;
  deliveryDate: string;
  /** False when it was marked ordered without an email. */
  byEmail: boolean;
  subject: string;
  body: string;
  total: number;
};

export type OrdersData = {
  requests: OrderRequest[];
  lines: OrderLine[];
  batches: OrderBatch[];
};

export type OrderState = "none" | "partial" | "full";

export function notePending(r: OrderRequest): boolean {
  return r.note.trim() !== "" && r.noteOrderedAt === null;
}

/**
 * Waiting (nothing ordered), partially ordered, or fully ordered — the
 * note counts as one more thing to action alongside the lines.
 */
export function requestState(r: OrderRequest, lines: OrderLine[]): OrderState {
  const hasNote = r.note.trim() !== "";
  const sent = lines.filter((l) => l.sentAt !== null).length;
  if (lines.length === 0) return hasNote && !notePending(r) ? "full" : "none";
  const base: OrderState = sent === 0 ? "none" : sent === lines.length ? "full" : "partial";
  if (!hasNote) return base;
  const noteDone = !notePending(r);
  if (base === "partial") return "partial";
  if (base === "full") return noteDone ? "full" : "partial";
  return noteDone ? "partial" : "none";
}

/** Once any line has gone to a supplier the request can't be deleted. */
export function isArchived(lines: OrderLine[]): boolean {
  return lines.some((l) => l.sentAt !== null);
}

export function lineTotal(line: Pick<OrderLine, "productId" | "qtyEach" | "qtyCtn">): number {
  const p = productById(line.productId);
  if (!p) return 0;
  return Math.round((line.qtyEach * p.priceEach + line.qtyCtn * (p.priceCtn ?? 0)) * 100) / 100;
}

export function qtyText(line: Pick<OrderLine, "productId" | "qtyEach" | "qtyCtn">): string {
  const p = productById(line.productId);
  const parts: string[] = [];
  if (line.qtyEach > 0) parts.push(`${line.qtyEach} × ${p?.unit ?? "unit"}`);
  if (line.qtyCtn > 0) parts.push(`${line.qtyCtn} ctn`);
  return parts.join(" + ");
}

/**
 * The next delivery an order placed now would make: the first delivery day
 * whose cutoff (cutoffHour on the day before) hasn't passed yet.
 */
export function nextDelivery(
  supplier: Supplier,
  today: string = todayISO(),
  minutesNow: number = nowMinutes(),
): string {
  for (let ahead = 1; ahead <= 14; ahead++) {
    const date = addDays(today, ahead);
    if (!supplier.deliveryDays.includes(weekdayIndex(date))) continue;
    const orderBy = addDays(date, -1);
    if (orderBy > today) return date;
    if (orderBy === today && minutesNow < supplier.cutoffHour * 60) return date;
  }
  return addDays(today, 7);
}

export function cutoffText(supplier: Supplier): string {
  const h = supplier.cutoffHour;
  const hour = h > 12 ? `${h - 12}pm` : h === 12 ? "12pm" : `${h}am`;
  const days = supplier.deliveryDays.map((d) => WEEKDAYS[d]).join(", ");
  return `Delivers ${days} · order by ${hour} the day before`;
}

export function orderEmailSubject(storeId: string, deliveryDate: string): string {
  return `Order – ${storeName(storeId)} store – delivery ${shortDate(deliveryDate)}`;
}

export function orderEmailBody(
  supplier: Supplier,
  storeId: string,
  deliveryDate: string,
  lines: Pick<OrderLine, "productId" | "qtyEach" | "qtyCtn">[],
): string {
  const rows = lines.map((l) => {
    const p = productById(l.productId);
    return `  ${p?.sku ?? ""}  ${p?.name ?? l.productId} — ${qtyText(l)}`;
  });
  return [
    `Hi ${supplier.name} team,`,
    "",
    `Please deliver the following to our ${storeName(storeId)} store:`,
    `Delivery: ${shortDate(deliveryDate)}`,
    "",
    ...rows,
    "",
    "Please reply to confirm. Thank you!",
    "Head office",
  ].join("\n");
}

// ---------------------------------------------------------------- seed data

function hm(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function seedOrders(today: string = todayISO()): OrdersData {
  const requests: OrderRequest[] = [];
  const lines: OrderLine[] = [];
  const batches: OrderBatch[] = [];

  // Two weeks of orders that have already gone out: one request per store on
  // most mornings, ordered from each supplier the same day.
  for (const store of STORES) {
    for (let back = 14; back >= 1; back--) {
      const date = addDays(today, -back);
      const r = rng(`order:${store.id}:${date}`);
      if (r.chance(0.3)) continue;
      const requestId = `req_${store.id}_${date}`;
      const submittedAt = `${date}T${hm(8, r.int(5, 50))}`;
      const hasNote = r.chance(0.15);
      requests.push({
        id: requestId,
        storeId: store.id,
        submittedAt,
        submittedBy: "Kitchen manager",
        note: hasNote ? r.pick(["Extra ginger for the weekend, please.", "Need 2 boxes of gloves (size M) — not in the list."]) : "",
        noteOrderedAt: hasNote ? `${date}T${hm(11, r.int(0, 59))}` : null,
      });
      for (const supplier of SUPPLIERS) {
        const chosen = PRODUCTS.filter((p) => p.supplierId === supplier.id && r.chance(0.3));
        if (chosen.length === 0) continue;
        const batchId = `b_${store.id}_${date}_${supplier.id}`;
        const sentAt = `${date}T${hm(r.int(9, Math.max(9, supplier.cutoffHour - 1)), r.int(0, 59))}`;
        const batchLines = chosen.map((p, i) => {
          const useCtn = p.ctnSize !== null && r.chance(0.4);
          const line: OrderLine = {
            id: `${batchId}_${i}`,
            requestId,
            storeId: store.id,
            productId: p.id,
            qtyEach: useCtn ? 0 : r.int(1, 8),
            qtyCtn: useCtn ? r.int(1, 2) : 0,
            sentAt,
            batchId,
            sentTotal: 0,
          };
          line.sentTotal = lineTotal(line);
          return line;
        });
        lines.push(...batchLines);
        const deliveryDate = nextDelivery(supplier, date, 9 * 60);
        batches.push({
          id: batchId,
          storeId: store.id,
          supplierId: supplier.id,
          sentAt,
          deliveryDate,
          byEmail: supplier.orderByEmail,
          subject: orderEmailSubject(store.id, deliveryDate),
          body: orderEmailBody(supplier, store.id, deliveryDate, batchLines),
          total: batchLines.reduce((t, l) => t + (l.sentTotal ?? 0), 0),
        });
      }
    }
  }

  // Waiting in the queue right now.
  const pending = (
    requestId: string,
    storeId: string,
    submittedAt: string,
    note: string,
    items: [string, number, number][],
  ) => {
    requests.push({ id: requestId, storeId, submittedAt, submittedBy: "Kitchen manager", note, noteOrderedAt: null });
    items.forEach(([productId, qtyEach, qtyCtn], i) =>
      lines.push({ id: `${requestId}_${i}`, requestId, storeId, productId, qtyEach, qtyCtn, sentAt: null, batchId: null, sentTotal: null }),
    );
  };
  pending("req_riverside_today", "riverside", `${today}T08:15`, "Salmon please cut into 1 kg portions if possible.", [
    ["salmon", 12, 0],
    ["prawn", 0, 1],
    ["avocado", 0, 2],
    ["nori", 2, 0],
    ["box-l", 0, 1],
  ]);
  pending("req_bayview_today", "bayview", `${today}T08:42`, "", [
    ["rice", 6, 0],
    ["tuna", 4, 0],
    ["cucumber", 5, 0],
  ]);

  // Partly done: the seafood went out yesterday, the produce hasn't yet.
  const yesterday = addDays(today, -1);
  const partId = "req_hillcrest_partial";
  requests.push({ id: partId, storeId: "hillcrest", submittedAt: `${yesterday}T15:10`, submittedBy: "Kitchen manager", note: "", noteOrderedAt: null });
  const sentLine: OrderLine = {
    id: `${partId}_0`,
    requestId: partId,
    storeId: "hillcrest",
    productId: "crab",
    qtyEach: 0,
    qtyCtn: 1,
    sentAt: `${yesterday}T15:40`,
    batchId: `b_hillcrest_${yesterday}_harbour_late`,
    sentTotal: 0,
  };
  sentLine.sentTotal = lineTotal(sentLine);
  lines.push(sentLine, {
    id: `${partId}_1`,
    requestId: partId,
    storeId: "hillcrest",
    productId: "lettuce",
    qtyEach: 0,
    qtyCtn: 1,
    sentAt: null,
    batchId: null,
    sentTotal: null,
  });
  const harbour = supplierById("harbour");
  const delivery = nextDelivery(harbour, yesterday, 15 * 60);
  batches.push({
    id: sentLine.batchId!,
    storeId: "hillcrest",
    supplierId: "harbour",
    sentAt: sentLine.sentAt!,
    deliveryDate: delivery,
    byEmail: true,
    subject: orderEmailSubject("hillcrest", delivery),
    body: orderEmailBody(harbour, "hillcrest", delivery, [sentLine]),
    total: sentLine.sentTotal ?? 0,
  });

  return { requests, lines, batches };
}
