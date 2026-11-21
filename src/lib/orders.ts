// Supplier ordering. Stores pick quantities from one shared catalogue; each
// product comes from one supplier. Orders land in a single head-office queue
// where the owner reviews each store's lines per supplier and sends them on.
// "Sending" here only builds the email text and marks the lines as ordered —
// nothing leaves the browser.
//
// Supplier names, products and prices are all invented.

import { addDays, nowMinutes, todayISO, weekdayIndex, WEEKDAYS, shortDate } from "./dates";
import { rng } from "./random";
import { STORES, storeName } from "./stores";

export type Supplier = {
  id: string;
  name: string;
  email: string;
  /** 0 = Mon … 6 = Sun */
  deliveryDays: number[];
  /** Orders must be in by this hour the day before a delivery. */
  cutoffHour: number;
};

export const SUPPLIERS: Supplier[] = [
  { id: "harbour", name: "Harbour Seafood Co.", email: "orders@harbour-seafood.example", deliveryDays: [0, 2, 4], cutoffHour: 14 },
  { id: "grain", name: "Golden Grain Rice", email: "sales@golden-grain.example", deliveryDays: [1, 4], cutoffHour: 12 },
  { id: "leaf", name: "Fresh Leaf Produce", email: "orders@freshleaf.example", deliveryDays: [0, 1, 2, 3, 4, 5], cutoffHour: 16 },
  { id: "pantry", name: "Pacific Pantry Wholesale", email: "orders@pacificpantry.example", deliveryDays: [2], cutoffHour: 15 },
  { id: "pack", name: "PackRight Packaging", email: "hello@packright.example", deliveryDays: [3], cutoffHour: 12 },
];

export function supplierById(id: string): Supplier {
  return SUPPLIERS.find((s) => s.id === id)!;
}

export type Product = {
  id: string;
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
  name: string,
  supplierId: string,
  unit: string,
  priceEach: number,
  ctnSize: number | null = null,
  priceCtn: number | null = null,
): Product => ({ id, name, supplierId, unit, priceEach, ctnSize, priceCtn });

export const PRODUCTS: Product[] = [
  P("salmon", "Atlantic salmon fillet", "harbour", "kg", 31.5),
  P("tuna", "Yellowfin tuna saku", "harbour", "kg", 44),
  P("prawn", "Cooked prawns 31/40", "harbour", "kg", 23.9, 10, 225),
  P("crab", "Crab stick (imitation)", "harbour", "pack", 6.2, 20, 115),
  P("rice", "Sushi rice, medium grain", "grain", "20 kg bag", 42, null, null),
  P("brownrice", "Brown rice", "grain", "10 kg bag", 29.5),
  P("vinegar", "Seasoned rice vinegar", "pantry", "5 L", 17.8, 4, 66),
  P("nori", "Nori sheets, full size", "pantry", "pack of 100", 21, 10, 199),
  P("wasabi", "Wasabi paste", "pantry", "tube", 4.1, 20, 74),
  P("ginger", "Pickled ginger", "pantry", "1 kg", 7.4, 10, 69),
  P("soy", "Soy sauce", "pantry", "18 L", 58),
  P("mayo", "Japanese mayonnaise", "pantry", "1 kg", 9.6, 10, 89),
  P("sesame", "Toasted sesame seeds", "pantry", "1 kg", 11.2),
  P("avocado", "Avocado", "leaf", "each", 1.9, 20, 34),
  P("cucumber", "Lebanese cucumber", "leaf", "kg", 4.8),
  P("lettuce", "Iceberg lettuce", "leaf", "each", 2.6, 12, 27),
  P("carrot", "Carrot", "leaf", "kg", 1.9),
  P("box-s", "Sushi box, small", "pack", "sleeve of 50", 9.5, 10, 88),
  P("box-l", "Sushi box, large", "pack", "sleeve of 50", 13.5, 10, 126),
  P("chopsticks", "Wrapped chopsticks", "pack", "pack of 100", 5.2, 30, 145),
  P("soyfish", "Soy sauce fish 3 mL", "pack", "bag of 500", 18, 6, 99),
];

export function productById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export type OrderLine = {
  id: string;
  storeId: string;
  productId: string;
  qtyEach: number;
  qtyCtn: number;
  submittedAt: string;
  submittedBy: string;
  /** Set when head office sends it on to the supplier. */
  sentAt: string | null;
  batchId: string | null;
  /** Prices frozen at send time, so later price edits don't change history. */
  sentTotal: number | null;
};

export type OrderNote = {
  id: string;
  storeId: string;
  text: string;
  submittedAt: string;
  submittedBy: string;
};

export type OrderBatch = {
  id: string;
  storeId: string;
  supplierId: string;
  sentAt: string;
  deliveryDate: string;
  subject: string;
  body: string;
  total: number;
};

export type OrdersData = {
  lines: OrderLine[];
  notes: OrderNote[];
  batches: OrderBatch[];
};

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
  return `Order – Shop Franchise ${storeName(storeId)} – delivery ${shortDate(deliveryDate)}`;
}

export function orderEmailBody(
  supplier: Supplier,
  storeId: string,
  deliveryDate: string,
  lines: OrderLine[],
): string {
  const rows = lines.map((l) => `  • ${productById(l.productId)?.name ?? l.productId} — ${qtyText(l)}`);
  return [
    `Hi ${supplier.name} team,`,
    "",
    `Please deliver the following to Shop Franchise ${storeName(storeId)}:`,
    `Delivery: ${shortDate(deliveryDate)}`,
    "",
    ...rows,
    "",
    "Please reply to confirm. Thank you!",
    "Shop Franchise head office",
  ].join("\n");
}

// ---------------------------------------------------------------- seed data

export function seedOrders(today: string = todayISO()): OrdersData {
  const lines: OrderLine[] = [];
  const notes: OrderNote[] = [];
  const batches: OrderBatch[] = [];

  for (const store of STORES) {
    // Two weeks of history that's already gone out, one batch per supplier
    // per delivery.
    for (let back = 14; back >= 1; back--) {
      const date = addDays(today, -back);
      for (const supplier of SUPPLIERS) {
        if (!supplier.deliveryDays.includes(weekdayIndex(addDays(date, 1)))) continue;
        const r = rng(`order:${store.id}:${date}:${supplier.id}`);
        if (r.chance(0.35)) continue;
        const products = PRODUCTS.filter((p) => p.supplierId === supplier.id);
        const chosen = products.filter(() => r.chance(0.55));
        if (chosen.length === 0) continue;
        const batchId = `b_${store.id}_${date}_${supplier.id}`;
        const sentAt = `${date}T${String(r.int(9, supplier.cutoffHour - 1)).padStart(2, "0")}:${String(r.int(0, 59)).padStart(2, "0")}`;
        const batchLines = chosen.map((p, i) => {
          const useCtn = p.ctnSize !== null && r.chance(0.4);
          const line: OrderLine = {
            id: `${batchId}_${i}`,
            storeId: store.id,
            productId: p.id,
            qtyEach: useCtn ? 0 : r.int(1, 8),
            qtyCtn: useCtn ? r.int(1, 2) : 0,
            submittedAt: `${date}T08:${String(r.int(10, 59)).padStart(2, "0")}`,
            submittedBy: "Kitchen manager",
            sentAt,
            batchId,
            sentTotal: 0,
          };
          line.sentTotal = lineTotal(line);
          return line;
        });
        lines.push(...batchLines);
        const deliveryDate = addDays(date, 1);
        batches.push({
          id: batchId,
          storeId: store.id,
          supplierId: supplier.id,
          sentAt,
          deliveryDate,
          subject: orderEmailSubject(store.id, deliveryDate),
          body: orderEmailBody(supplier, store.id, deliveryDate, batchLines),
          total: batchLines.reduce((t, l) => t + (l.sentTotal ?? 0), 0),
        });
      }
    }
  }

  // Waiting in the office queue right now.
  const pending: [string, string, number, number][] = [
    ["riverside", "salmon", 12, 0],
    ["riverside", "avocado", 0, 2],
    ["riverside", "nori", 2, 0],
    ["riverside", "box-l", 0, 1],
    ["bayview", "rice", 6, 0],
    ["bayview", "tuna", 4, 0],
    ["bayview", "cucumber", 5, 0],
  ];
  pending.forEach(([storeId, productId, qtyEach, qtyCtn], i) => {
    lines.push({
      id: `pending_${i}`,
      storeId,
      productId,
      qtyEach,
      qtyCtn,
      submittedAt: `${today}T08:${String(15 + i * 3).padStart(2, "0")}`,
      submittedBy: "Kitchen manager",
      sentAt: null,
      batchId: null,
      sentTotal: null,
    });
  });
  notes.push({
    id: "note_1",
    storeId: "riverside",
    text: "Salmon please cut into 1 kg portions if possible.",
    submittedAt: `${today}T08:16`,
    submittedBy: "Kitchen manager",
  });

  return { lines, notes, batches };
}
