import { describe, expect, it } from "vitest";

import {
  FRIDGE_MAX_C,
  FREEZER_MAX_C,
  RICE_PH_MAX,
  checkByKey,
  checkState,
  checksFor,
  dayState,
  entryBreaches,
  isBreach,
  type FieldDef,
  type HaccpEntry,
} from "./haccp";
import { storeById } from "./stores";

const riverside = storeById("riverside");
const hillcrest = storeById("hillcrest");

const limitField = (limit: FieldDef["limit"]): FieldDef => ({
  key: "temp",
  label: "Temperature",
  unit: "°C",
  min: -10,
  max: 30,
  step: 0.1,
  limit,
});

const entry = (check: HaccpEntry["check"], slot: string, values: Record<string, number> = {}): HaccpEntry => ({
  id: `${check}-${slot}`,
  storeId: "riverside",
  date: "2026-11-23",
  check,
  slot,
  values,
  correctiveAction: "",
  staffName: "Kai",
  time: "08:00",
});

describe("critical limits", () => {
  it("flags a fridge above 5 °C and not at 5 °C", () => {
    const field = limitField({ max: FRIDGE_MAX_C, text: "≤ 5 °C" });
    expect(isBreach(field, 5)).toBe(false);
    expect(isBreach(field, 4.9)).toBe(false);
    expect(isBreach(field, 5.1)).toBe(true);
  });

  it("flags a freezer warmer than −15 °C", () => {
    const field = limitField({ max: FREEZER_MAX_C, text: "≤ −15 °C" });
    expect(isBreach(field, -15)).toBe(false);
    expect(isBreach(field, -14.9)).toBe(true);
  });

  it("flags sushi rice above pH 4.6", () => {
    const field = limitField({ max: RICE_PH_MAX, text: "≤ 4.6" });
    expect(isBreach(field, 4.6)).toBe(false);
    expect(isBreach(field, 4.61)).toBe(true);
  });

  it("supports a minimum limit too", () => {
    const field = limitField({ min: 0, text: "≥ 0" });
    expect(isBreach(field, 0)).toBe(false);
    expect(isBreach(field, -0.1)).toBe(true);
  });

  it("never flags a reading with no limit", () => {
    expect(isBreach(limitField(undefined), 99)).toBe(false);
  });
});

describe("which checks a store runs", () => {
  it("skips the sushi train at a store without one", () => {
    expect(checksFor(riverside).map((c) => c.key)).toContain("train");
    expect(checksFor(hillcrest).map((c) => c.key)).not.toContain("train");
  });

  it("gives each check its slots", () => {
    expect(checkByKey("rice").slots).toHaveLength(3);
    expect(checkByKey("fridge").slots).toHaveLength(1);
  });
});

describe("entry breaches", () => {
  it("returns only the fields over their limit", () => {
    const e = entry("fridge", "daily", { fridge1: 7.2, fridge2: 3.1, freezer1: -18 });
    const breached = entryBreaches(riverside, e);
    expect(breached).toHaveLength(1);
    expect(breached[0].key).toBe("fridge1");
  });

  it("ignores fields that were left empty", () => {
    const e = entry("rice", "b1", { ph: 4.2 });
    expect(entryBreaches(riverside, e)).toEqual([]);
  });
});

describe("check completion", () => {
  it("is none, partial or full depending on the slots filled", () => {
    const rice = checkByKey("rice");
    expect(checkState([], rice)).toBe("none");
    expect(checkState([entry("rice", "b1")], rice)).toBe("partial");
    const all = rice.slots.map((s) => entry("rice", s.key));
    expect(checkState(all, rice)).toBe("full");
  });

  it("rolls the checks up to a day state", () => {
    const everySlot = checksFor(riverside).flatMap((c) => c.slots.map((s) => entry(c.key, s.key)));
    expect(dayState(riverside, everySlot)).toBe("full");
    expect(dayState(riverside, [])).toBe("none");
    expect(dayState(riverside, everySlot.slice(1))).toBe("partial");
  });
});
