// HACCP food safety records: the daily checks a sushi store keeps for the
// food-safety plan. Each check has one or more time slots per day, each slot
// records a few readings, and a reading outside its critical limit must carry
// a corrective action before it can be saved.
//
// Limits: fridge ≤ 5 °C and freezer ≤ −15 °C follow FSANZ Standard 3.2.2's
// cold-holding rule (with the freezer ceiling as a tolerance). The sushi-rice
// pH ≤ 4.6 is the usual acidified-rice limit. Treat all of them as demo
// values, not food-safety advice.

import { addDays, todayISO } from "./dates";
import { rng } from "./random";
import { seedNamesFor } from "./roster";
import { STORES, type Store } from "./stores";

export type CheckKey = "fridge" | "rice" | "train" | "display";

export type FieldDef = {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Critical limit: a value above `max` (or below `min`) is a breach. */
  limit?: { max?: number; min?: number; text: string };
};

export type SlotDef = { key: string; label: string };

export type CheckDef = {
  key: CheckKey;
  title: string;
  description: string;
  slots: SlotDef[];
  fields: (store: Store) => FieldDef[];
};

export const FRIDGE_MAX_C = 5;
export const FREEZER_MAX_C = -15;
export const RICE_PH_MAX = 4.6;
export const DISPLAY_MAX_C = 5;

export const CHECKS: CheckDef[] = [
  {
    key: "fridge",
    title: "Fridges & freezers",
    description: "Every unit once a day, before service.",
    slots: [{ key: "daily", label: "Daily check" }],
    fields: (store) => [
      ...Array.from({ length: store.fridges }, (_, i) => ({
        key: `fridge${i + 1}`,
        label: `Fridge ${i + 1}`,
        unit: "°C",
        min: -10,
        max: 30,
        step: 0.1,
        limit: { max: FRIDGE_MAX_C, text: `≤ ${FRIDGE_MAX_C} °C` },
      })),
      ...Array.from({ length: store.freezers }, (_, i) => ({
        key: `freezer${i + 1}`,
        label: `Freezer ${i + 1}`,
        unit: "°C",
        min: -40,
        max: 10,
        step: 0.1,
        limit: { max: FREEZER_MAX_C, text: `≤ ${FREEZER_MAX_C} °C` },
      })),
    ],
  },
  {
    key: "rice",
    title: "Sushi rice prep",
    description: "pH of each batch after seasoning. Rice above the limit can't be used.",
    slots: [
      { key: "b1", label: "Batch 1 · opening" },
      { key: "b2", label: "Batch 2 · lunch" },
      { key: "b3", label: "Batch 3 · dinner" },
    ],
    fields: () => [
      {
        key: "ph",
        label: "pH of rice slurry",
        unit: "pH",
        min: 2,
        max: 8,
        step: 0.01,
        limit: { max: RICE_PH_MAX, text: `≤ ${RICE_PH_MAX}` },
      },
      { key: "temp", label: "Rice temperature", unit: "°C", min: 0, max: 90, step: 0.1 },
    ],
  },
  {
    key: "train",
    title: "Sushi train",
    description: "Plates past their time on the belt are thrown out at each check.",
    slots: [
      { key: "t1", label: "Throw 1 · 12:00" },
      { key: "t2", label: "Throw 2 · 15:00" },
      { key: "t3", label: "Throw 3 · 19:00" },
    ],
    fields: () => [
      { key: "temp", label: "Product temperature", unit: "°C", min: -5, max: 40, step: 0.1 },
      { key: "plates", label: "Plates thrown out", unit: "plates", min: 0, max: 300, step: 1 },
    ],
  },
  {
    key: "display",
    title: "Display cabinet",
    description: "Cold display, checked when it's filled and again mid-afternoon.",
    slots: [
      { key: "am", label: "Morning fill" },
      { key: "pm", label: "Afternoon" },
    ],
    fields: () => [
      {
        key: "temp",
        label: "Cabinet temperature",
        unit: "°C",
        min: -5,
        max: 30,
        step: 0.1,
        limit: { max: DISPLAY_MAX_C, text: `≤ ${DISPLAY_MAX_C} °C` },
      },
    ],
  },
];

/** The checks a store runs: stores with no sushi train skip that one. */
export function checksFor(store: Store): CheckDef[] {
  return CHECKS.filter((c) => c.key !== "train" || store.hasTrain);
}

export function checkByKey(key: CheckKey): CheckDef {
  return CHECKS.find((c) => c.key === key)!;
}

export type HaccpEntry = {
  id: string;
  storeId: string;
  date: string;
  check: CheckKey;
  slot: string;
  values: Record<string, number>;
  correctiveAction: string;
  staffName: string;
  time: string;
};

export function isBreach(field: FieldDef, value: number): boolean {
  if (!field.limit) return false;
  if (field.limit.max !== undefined && value > field.limit.max) return true;
  if (field.limit.min !== undefined && value < field.limit.min) return true;
  return false;
}

export function entryBreaches(store: Store, entry: HaccpEntry): FieldDef[] {
  return checkByKey(entry.check)
    .fields(store)
    .filter((f) => entry.values[f.key] !== undefined && isBreach(f, entry.values[f.key]));
}

export type SlotState = "none" | "partial" | "full";

export function checkState(entries: HaccpEntry[], check: CheckDef): SlotState {
  const done = check.slots.filter((s) => entries.some((e) => e.check === check.key && e.slot === s.key)).length;
  if (done === 0) return "none";
  return done === check.slots.length ? "full" : "partial";
}

export function dayState(store: Store, entries: HaccpEntry[]): SlotState {
  const states = checksFor(store).map((c) => checkState(entries, c));
  if (states.every((s) => s === "full")) return "full";
  if (states.every((s) => s === "none")) return "none";
  return "partial";
}

// ---------------------------------------------------------------- seed data

const ACTIONS = {
  fridge: [
    "Door left ajar after delivery. Closed, re-checked 30 min later at 3.8 °C.",
    "Moved stock to Fridge 1, called refrigeration tech.",
  ],
  freezer: ["Defrost cycle running. Re-checked after 20 min at −18 °C."],
  rice: ["Batch discarded, re-seasoned new batch (pH 4.2)."],
  display: ["Cabinet overloaded. Removed 6 trays to cool room, re-checked at 4.5 °C."],
};

function seededEntry(
  store: Store,
  date: string,
  check: CheckDef,
  slot: SlotDef,
  seed: string,
  time: string,
): HaccpEntry {
  const r = rng(seed);
  const names = seedNamesFor(store.id);
  const values: Record<string, number> = {};
  let action = "";
  const breach = r.chance(0.04);
  for (const f of check.fields(store)) {
    let v: number;
    if (f.key.startsWith("fridge")) v = r.round(1.5, 4.6, 0.1);
    else if (f.key.startsWith("freezer")) v = r.round(-22, -17, 0.1);
    else if (f.key === "ph") v = r.round(3.9, 4.4, 0.01);
    else if (check.key === "rice") v = r.round(28, 36, 0.1);
    else if (f.key === "plates") v = r.int(0, 14);
    else if (check.key === "train") v = r.round(12, 19, 0.1);
    else v = r.round(2.0, 4.7, 0.1);
    values[f.key] = Number(v.toFixed(2));
  }
  if (breach) {
    const f = check.fields(store).find((x) => x.limit);
    if (f?.limit?.max !== undefined) {
      const over = f.key === "ph" ? 0.2 : f.key.startsWith("freezer") ? 4 : 2.5;
      values[f.key] = Number((f.limit.max + over).toFixed(2));
      const pool = f.key.startsWith("freezer")
        ? ACTIONS.freezer
        : f.key.startsWith("fridge")
          ? ACTIONS.fridge
          : check.key === "rice"
            ? ACTIONS.rice
            : ACTIONS.display;
      action = r.pick(pool);
    }
  }
  return {
    id: `h_${store.id}_${date}_${check.key}_${slot.key}`,
    storeId: store.id,
    date,
    check: check.key,
    slot: slot.key,
    values,
    correctiveAction: action,
    staffName: r.pick(names),
    time,
  };
}

const SLOT_TIMES: Record<string, string> = {
  daily: "08:20",
  b1: "09:05",
  b2: "11:40",
  b3: "16:10",
  t1: "12:05",
  t2: "15:10",
  t3: "19:05",
  am: "10:15",
  pm: "14:45",
};

export function seedHaccp(today: string = todayISO()): HaccpEntry[] {
  const out: HaccpEntry[] = [];
  for (const store of STORES) {
    for (let back = 45; back >= 1; back--) {
      const date = addDays(today, -back);
      for (const check of checksFor(store)) {
        for (const slot of check.slots) {
          const seed = `haccp:${store.id}:${date}:${check.key}:${slot.key}`;
          // A few slots each month are simply never filled in.
          if (rng(seed + ":skip").chance(0.025)) continue;
          out.push(seededEntry(store, date, check, slot, seed, SLOT_TIMES[slot.key]));
        }
      }
    }
    // Today: the morning checks are done, the rest is waiting for the demo user.
    const fridge = checkByKey("fridge");
    const rice = checkByKey("rice");
    const todaySeed = `haccp:${store.id}:${today}`;
    const f = seededEntry(store, today, fridge, fridge.slots[0], todaySeed + ":fridge", "08:12");
    out.push({ ...f, correctiveAction: "", values: clampToLimits(store, fridge, f.values) });
    if (store.id !== "hillcrest") {
      const r1 = seededEntry(store, today, rice, rice.slots[0], todaySeed + ":rice", "09:02");
      out.push({ ...r1, correctiveAction: "", values: clampToLimits(store, rice, r1.values) });
    }
  }
  return out;
}

function clampToLimits(store: Store, check: CheckDef, values: Record<string, number>) {
  const out = { ...values };
  for (const f of check.fields(store)) {
    if (f.limit?.max !== undefined && out[f.key] > f.limit.max) out[f.key] = f.limit.max - 0.6;
  }
  return out;
}
