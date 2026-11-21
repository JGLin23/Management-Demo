// Cash check-out: at close, staff count the till and type in what the POS
// says cash takings should be. One record per store per day; saving again
// overwrites it.
//
//   actual   = counted − float          (the real takings)
//   variance = actual + receipts − POS  (+ over, − short)
//
// Receipts are paid-outs from the till (e.g. a supplier paid in cash) with a
// docket kept as evidence. The float is snapshotted onto each record, so a
// later change to the store's float never rewrites history.
//
// Every dollar figure in the seed is randomly generated, not store data.

import { addDays, todayISO } from "./dates";
import { rng } from "./random";
import { seedNamesFor } from "./roster";
import { STORES } from "./stores";

export type CashLog = {
  storeId: string;
  date: string;
  staffName: string;
  counted: number;
  pos: number;
  receipts: number;
  float: number;
  note: string;
  savedAt: string;
};

/** Variance within this many dollars either way counts as balanced. */
export const VARIANCE_TOLERANCE = 5;

export function actualCash(log: Pick<CashLog, "counted" | "float">): number {
  return round2(log.counted - log.float);
}

export function variance(log: Pick<CashLog, "counted" | "float" | "receipts" | "pos">): number {
  return round2(actualCash(log) + log.receipts - log.pos);
}

export type VarianceState = "balanced" | "over" | "short";

export function varianceState(v: number): VarianceState {
  if (Math.abs(v) <= VARIANCE_TOLERANCE) return "balanced";
  return v > 0 ? "over" : "short";
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function money(n: number): string {
  return n.toLocaleString("en-AU", { style: "currency", currency: "AUD" });
}

export function signedMoney(n: number): string {
  if (n === 0) return money(0);
  return `${n > 0 ? "+" : "−"}${money(Math.abs(n))}`;
}

export function seedCash(today: string = todayISO()): CashLog[] {
  const out: CashLog[] = [];
  for (const store of STORES) {
    const names = seedNamesFor(store.id);
    for (let back = 75; back >= 1; back--) {
      const date = addDays(today, -back);
      const r = rng(`cash:${store.id}:${date}`);
      if (r.chance(0.03)) continue; // the odd day nobody counted
      const pos = r.round(380, 1450, 0.05);
      const receipts = r.chance(0.25) ? r.round(12, 85, 0.05) : 0;
      const roll = r.next();
      const drift = roll < 0.8 ? r.round(-2, 2, 0.05) : roll < 0.9 ? -r.round(8, 40, 0.05) : r.round(6, 25, 0.05);
      const counted = round2(store.defaultFloat + pos - receipts + drift);
      out.push({
        storeId: store.id,
        date,
        staffName: r.pick(names),
        counted,
        pos: round2(pos),
        receipts: round2(receipts),
        float: store.defaultFloat,
        note: drift < -8 ? "Re-counted twice, same result." : "",
        savedAt: `${date}T21:${String(r.int(30, 59)).padStart(2, "0")}`,
      });
    }
  }
  return out;
}
