import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  daysBetween,
  hmToMinutes,
  longDate,
  mondayOf,
  monthLabel,
  monthOf,
  minutesToHM,
  nowHM,
  shortDate,
  todayISO,
  weekDates,
  weekRangeText,
  weekdayIndex,
} from "./dates";

describe("today in Melbourne", () => {
  it("uses the Melbourne day, not the UTC day", () => {
    // 13:30 UTC on 22 Nov is 00:30 on 23 Nov in Melbourne (AEDT, +11).
    const now = new Date("2026-11-22T13:30:00Z");
    expect(todayISO(now)).toBe("2026-11-23");
    expect(nowHM(now)).toBe("00:30");
  });

  it("still uses the previous day just before Melbourne midnight", () => {
    const now = new Date("2026-11-22T12:59:00Z"); // 23:59 Melbourne
    expect(todayISO(now)).toBe("2026-11-22");
    expect(nowHM(now)).toBe("23:59");
  });

  it("handles the daylight-saving change without moving the day", () => {
    // Melbourne leaves AEDT for AEST at 03:00 on 5 Apr 2026.
    expect(todayISO(new Date("2026-04-04T15:30:00Z"))).toBe("2026-04-05");
    expect(addDays("2026-04-04", 1)).toBe("2026-04-05");
  });
});

describe("date arithmetic", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("treats Monday as weekday 0", () => {
    expect(weekdayIndex("2026-11-23")).toBe(0);
    expect(weekdayIndex("2026-11-29")).toBe(6);
  });

  it("finds the Monday of a week", () => {
    expect(mondayOf("2026-11-23")).toBe("2026-11-23");
    expect(mondayOf("2026-11-25")).toBe("2026-11-23");
    expect(mondayOf("2026-11-29")).toBe("2026-11-23");
  });

  it("builds a seven-day week", () => {
    const week = weekDates("2026-11-23");
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-11-23");
    expect(week[6]).toBe("2026-11-29");
  });

  it("counts days between two dates", () => {
    expect(daysBetween("2026-11-01", "2026-11-30")).toBe(29);
    expect(daysBetween("2026-11-30", "2026-11-01")).toBe(-29);
    expect(daysBetween("2026-11-01", "2026-11-01")).toBe(0);
  });
});

describe("formatting", () => {
  it("formats short and long dates", () => {
    expect(shortDate("2026-11-23")).toBe("Mon 23 Nov");
    expect(longDate("2026-11-23")).toBe("23 Nov 2026");
  });

  it("formats a week range inside one month", () => {
    expect(weekRangeText("2026-11-23")).toBe("23 – 29 Nov 2026");
  });

  it("repeats the month when a week spans two", () => {
    expect(weekRangeText("2026-11-30")).toBe("30 Nov – 6 Dec 2026");
  });

  it("labels a month", () => {
    expect(monthOf("2026-11-23")).toBe("2026-11");
    expect(monthLabel("2026-11")).toBe("November 2026");
  });

  it("adds months across a year boundary", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-01", 12)).toBe("2027-01");
  });
});

describe("times of day", () => {
  it("parses HH:MM", () => {
    expect(hmToMinutes("09:30")).toBe(570);
    expect(hmToMinutes("9:30")).toBe(570);
    expect(hmToMinutes("00:00")).toBe(0);
    expect(hmToMinutes(" 23:59 ")).toBe(1439);
  });

  it("rejects times that don't exist", () => {
    expect(hmToMinutes("24:00")).toBeNull();
    expect(hmToMinutes("9:60")).toBeNull();
    expect(hmToMinutes("nine")).toBeNull();
    expect(hmToMinutes("")).toBeNull();
  });

  it("formats minutes back to HH:MM", () => {
    expect(minutesToHM(570)).toBe("09:30");
    expect(minutesToHM(0)).toBe("00:00");
    expect(minutesToHM(1440)).toBe("24:00");
  });
});
