// Every "today" in the app comes from here, in Melbourne time, so the server
// render and the browser agree on which day it is wherever either one runs.
// Dates travel as plain "YYYY-MM-DD" strings; arithmetic is done in UTC on
// those strings so no local timezone ever shifts a day.

export const TIME_ZONE = "Australia/Melbourne";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Today's date in Melbourne, "YYYY-MM-DD". */
export function todayISO(now: Date = new Date()): string {
  return dayFormatter.format(now);
}

/** The current Melbourne time, "HH:MM" (24-hour). */
export function nowHM(now: Date = new Date()): string {
  return timeFormatter.format(now);
}

/** Minutes since Melbourne midnight. */
export function nowMinutes(now: Date = new Date()): number {
  const [h, m] = nowHM(now).split(":").map(Number);
  return h * 60 + m;
}

function toUTC(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTC(d);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(iso: string): number {
  return (toUTC(iso).getUTCDay() + 6) % 7;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "Fri 21 Nov" */
export function shortDate(iso: string): string {
  const d = toUTC(iso);
  return `${WEEKDAYS[weekdayIndex(iso)]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "21 Nov 2026" */
export function longDate(iso: string): string {
  const d = toUTC(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "17 – 23 Nov 2026" for a Monday. */
export function weekRangeText(monday: string): string {
  const a = toUTC(monday);
  const b = toUTC(addDays(monday, 6));
  const left =
    a.getUTCMonth() === b.getUTCMonth()
      ? `${a.getUTCDate()}`
      : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]}`;
  return `${left} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}

/** "YYYY-MM" */
export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

/** "November 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${LONG_MONTHS[m - 1]} ${y}`;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** "HH:MM" → minutes since midnight, or null when malformed. */
export function hmToMinutes(hm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function minutesToHM(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
