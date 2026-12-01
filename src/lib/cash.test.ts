import { describe, expect, it } from "vitest";

import {
  VARIANCE_TOLERANCE,
  actualCash,
  money,
  round2,
  seedCash,
  signedMoney,
  variance,
  varianceState,
} from "./cash";
import { STORES } from "./stores";

const log = (counted: number, float: number, receipts = 0, pos = 0) => ({
  counted,
  float,
  receipts,
  pos,
});

describe("actual cash", () => {
  it("subtracts the float from the count", () => {
    expect(actualCash({ counted: 1000, float: 300 })).toBe(700);
  });

  it("rounds to cents so float noise can't leak into reports", () => {
    expect(actualCash({ counted: 1000.1, float: 300.05 })).toBe(700.05);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});

describe("variance", () => {
  it("is zero when the till matches the POS", () => {
    // 1000 counted less a 300 float leaves the 700 the POS says it took.
    expect(variance(log(1000, 300, 0, 700))).toBe(0);
  });

  it("adds receipts back before comparing with the POS", () => {
    // 950 counted less a 300 float is 650; the 50 paid out makes it 700.
    expect(variance(log(950, 300, 50, 700))).toBe(0);
    expect(actualCash({ counted: 950, float: 300 })).toBe(650);
  });

  it("is positive when the till is over and negative when short", () => {
    expect(variance(log(1005, 300, 0, 700))).toBe(5);
    expect(variance(log(995, 300, 0, 700))).toBe(-5);
  });

  it("is tolerance-tolerant at the boundary", () => {
    expect(varianceState(VARIANCE_TOLERANCE)).toBe("balanced");
    expect(varianceState(-VARIANCE_TOLERANCE)).toBe("balanced");
    expect(varianceState(VARIANCE_TOLERANCE + 0.01)).toBe("over");
    expect(varianceState(-VARIANCE_TOLERANCE - 0.01)).toBe("short");
    expect(varianceState(0)).toBe("balanced");
  });
});

describe("money formatting", () => {
  it("formats AUD in the Australian style", () => {
    expect(money(1234.5)).toBe("$1,234.50");
    expect(money(0)).toBe("$0.00");
  });

  it("signs over and short amounts", () => {
    expect(signedMoney(0)).toBe("$0.00");
    expect(signedMoney(12.5)).toBe("+$12.50");
    expect(signedMoney(-12.5)).toBe("−$12.50"); // U+2212 minus
  });
});

describe("seeded cash history", () => {
  const today = "2026-11-30";
  const history = seedCash(today);

  it("is deterministic for a given day", () => {
    expect(seedCash(today)).toEqual(history);
  });

  it("covers 75 past days for every store, minus a few uncounted days", () => {
    expect(history.length).toBeGreaterThan(200);
    expect(history.length).toBeLessThanOrEqual(STORES.length * 75);
  });

  it("never includes today or the future", () => {
    expect(history.every((r) => r.date < today)).toBe(true);
  });

  it("snapshots the float and derives counted from it", () => {
    for (const record of history) {
      const store = STORES.find((s) => s.id === record.storeId);
      expect(store).toBeDefined();
      expect(record.float).toBe(store!.defaultFloat);
      expect(actualCash(record)).toBe(round2(record.counted - record.float));
    }
  });

  it("keeps variances inside the seeded drift range", () => {
    for (const record of history) {
      const v = variance(record);
      expect(v).toBeGreaterThanOrEqual(-40);
      expect(v).toBeLessThanOrEqual(25);
    }
  });
});
