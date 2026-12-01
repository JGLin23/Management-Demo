import { describe, expect, it } from "vitest";

import {
  breakText,
  contractState,
  hoursText,
  isEditableWeek,
  parseTimeInput,
  shiftError,
  shiftMinutes,
  suggestedBreak,
  type Person,
} from "./roster";

const person = (contractHours: number | null): Person => ({
  id: "p1",
  name: "Kai",
  legalName: "Kai Morrison",
  employment: contractHours === null ? "casual" : "full-time",
  contractHours,
});

describe("shift length", () => {
  it("subtracts the break from the time on shift", () => {
    expect(shiftMinutes({ start: "09:00", finish: "17:00", breakMin: 30 })).toBe(450);
    expect(shiftMinutes({ start: "09:00", finish: "17:00", breakMin: 0 })).toBe(480);
  });

  it("returns zero for an unreadable or overnight shift", () => {
    expect(shiftMinutes({ start: "17:00", finish: "09:00", breakMin: 0 })).toBe(0);
    expect(shiftMinutes({ start: "9am", finish: "17:00", breakMin: 0 })).toBe(0);
  });

  it("never goes negative when the break is too long", () => {
    expect(shiftMinutes({ start: "09:00", finish: "10:00", breakMin: 90 })).toBe(0);
  });
});

describe("hours text", () => {
  it("prints whole and fractional hours", () => {
    expect(hoursText(0)).toBe("0 hr");
    expect(hoursText(480)).toBe("8 hr");
    expect(hoursText(450)).toBe("7.5 hr");
    expect(hoursText(465)).toBe("7.75 hr");
  });
});

describe("validating a typed shift", () => {
  it("accepts a normal shift", () => {
    expect(shiftError("09:00", "17:00", 30)).toBeNull();
  });

  it("rejects unreadable times", () => {
    expect(shiftError("9am", "17:00", 0)).toContain("24-hour");
  });

  it("rejects a finish before the start", () => {
    expect(shiftError("17:00", "17:00", 0)).toContain("Finish must be after start");
    expect(shiftError("17:00", "09:00", 0)).toContain("Finish must be after start");
  });

  it("rejects a negative or oversized break", () => {
    expect(shiftError("09:00", "17:00", -30)).toContain("negative");
    expect(shiftError("09:00", "10:00", 60)).toContain("longer than the shift");
  });
});

describe("parsing what people actually type", () => {
  it("accepts the common shapes", () => {
    expect(parseTimeInput("9")).toBe("09:00");
    expect(parseTimeInput("930")).toBe("09:30");
    expect(parseTimeInput("0930")).toBe("09:30");
    expect(parseTimeInput("9:30")).toBe("09:30");
    expect(parseTimeInput("17")).toBe("17:00");
  });

  it("accepts am/pm", () => {
    expect(parseTimeInput("5pm")).toBe("17:00");
    expect(parseTimeInput("5:30pm")).toBe("17:30");
    expect(parseTimeInput("12am")).toBe("00:00");
    expect(parseTimeInput("12pm")).toBe("12:00");
  });

  it("returns null for nonsense", () => {
    expect(parseTimeInput("")).toBeNull();
    expect(parseTimeInput("lunch")).toBeNull();
    expect(parseTimeInput("25")).toBeNull();
    expect(parseTimeInput("9:75")).toBeNull();
    expect(parseTimeInput("13pm")).toBeNull();
  });
});

describe("breaks and contracts", () => {
  it("suggests an unpaid break once a shift passes five hours", () => {
    expect(suggestedBreak("09:00", "14:00")).toBe(0);
    expect(suggestedBreak("09:00", "14:01")).toBe(30);
    expect(suggestedBreak("09:00", "09:00")).toBe(0);
  });

  it("labels a break", () => {
    expect(breakText(0)).toBe("No break");
    expect(breakText(30)).toBe("30 min break");
  });

  it("compares rostered minutes with contracted hours", () => {
    expect(contractState(person(null), 600)).toBe("none");
    expect(contractState(person(20), 1199)).toBe("under");
    expect(contractState(person(20), 1200)).toBe("met");
    expect(contractState(person(20), 1320)).toBe("met");
    expect(contractState(person(20), 1321)).toBe("over");
  });

  it("locks past weeks but not this one", () => {
    expect(isEditableWeek("2026-11-16", "2026-11-25")).toBe(false);
    expect(isEditableWeek("2026-11-23", "2026-11-25")).toBe(true);
    expect(isEditableWeek("2026-11-30", "2026-11-25")).toBe(true);
  });
});
