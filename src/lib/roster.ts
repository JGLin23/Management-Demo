// Rostering. A person is entered once for the whole business; a placement puts
// that person on one store's Kitchen or Front-of-house roster; a shift hangs
// off a person + store + section + day. So the same human can appear on two
// stores' rosters as one record.
//
// Every name here is invented for the demo.

import { addDays, hmToMinutes, mondayOf, weekDates } from "./dates";
import { rng } from "./random";

export type Section = "kitchen" | "foh";
export const SECTIONS: Section[] = ["kitchen", "foh"];

export function isSection(value: unknown): value is Section {
  return value === "kitchen" || value === "foh";
}

export function sectionLabel(section: Section): string {
  return section === "kitchen" ? "Kitchen roster" : "Front-of-house roster";
}

export type Employment = "casual" | "part-time" | "full-time";

export const EMPLOYMENT_LABEL: Record<Employment, string> = {
  casual: "Casual",
  "part-time": "Part-time",
  "full-time": "Full-time",
};

export type Person = {
  id: string;
  /** What the store calls them: shown on every roster. */
  name: string;
  /** Payroll identity: owner-only. */
  legalName: string;
  employment: Employment;
  /** Contracted hours per week (part/full-time only). */
  contractHours: number | null;
};

export type Placement = { personId: string; storeId: string; section: Section };

export const KITCHEN_STATIONS = ["Sushi bar", "Hot kitchen", "Prep", "Dishes"] as const;
export type Station = (typeof KITCHEN_STATIONS)[number];

export type Shift = {
  id: string;
  personId: string;
  storeId: string;
  section: Section;
  date: string;
  start: string;
  finish: string;
  breakMin: number;
  station: Station | null;
};

export type RosterData = {
  people: Person[];
  placements: Placement[];
  shifts: Shift[];
};

/** Minutes worked in one shift: finish − start − break, never negative. */
export function shiftMinutes(s: Pick<Shift, "start" | "finish" | "breakMin">): number {
  const a = hmToMinutes(s.start);
  const b = hmToMinutes(s.finish);
  if (a === null || b === null || b <= a) return 0;
  return Math.max(0, b - a - s.breakMin);
}

export function hoursText(minutes: number): string {
  if (minutes === 0) return "0 hr";
  const h = minutes / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(2).replace(/0$/, "")} hr`;
}

/** Validate a shift typed into the grid; returns an error message or null. */
export function shiftError(start: string, finish: string, breakMin: number): string | null {
  const a = hmToMinutes(start);
  const b = hmToMinutes(finish);
  if (a === null || b === null) return "Use 24-hour times like 09:30.";
  if (b <= a) return "Finish must be after start (overnight shifts aren't supported).";
  if (!Number.isFinite(breakMin) || breakMin < 0) return "Break can't be negative.";
  if (breakMin >= b - a) return "Break is longer than the shift.";
  return null;
}

/**
 * A time typed into a roster cell → "HH:MM", or null. Accepts the shapes
 * people actually type: 9, 930, 0930, 9:30, 17, 5pm, 5:30pm.
 */
export function parseTimeInput(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (s === "") return null;
  const m = /^(\d{1,2})(?::?(\d{2}))?(am|pm)?$/.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    if (m[3] === "pm" && h !== 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export const BREAK_OPTIONS = [0, 30, 60, 90];

export function breakText(min: number): string {
  return min ? `${min} min break` : "No break";
}

/** Suggested unpaid break: 30 minutes once a shift passes 5 hours. */
export function suggestedBreak(start: string, finish: string): number {
  const a = hmToMinutes(start);
  const b = hmToMinutes(finish);
  if (a === null || b === null || b <= a) return 0;
  return b - a > 300 ? 30 : 0;
}

/** Past weeks are history and read-only; this week and later can be edited. */
export function isEditableWeek(monday: string, today: string): boolean {
  return monday >= mondayOf(today);
}

export type ContractState = "none" | "under" | "met" | "over";

export function contractState(person: Person, weekMinutes: number): ContractState {
  if (person.contractHours === null) return "none";
  const target = person.contractHours * 60;
  if (weekMinutes < target) return "under";
  if (weekMinutes > target + 120) return "over";
  return "met";
}

// ---------------------------------------------------------------- seed data

type SeedPerson = Omit<Person, "id"> & { places: [string, Section][] };

const SEED_PEOPLE: SeedPerson[] = [
  { name: "Kai", legalName: "Kai Morrison", employment: "full-time", contractHours: 38, places: [["riverside", "kitchen"]] },
  { name: "Mina", legalName: "Mina Sato", employment: "part-time", contractHours: 24, places: [["riverside", "kitchen"]] },
  { name: "Theo", legalName: "Theodore Grant", employment: "casual", contractHours: null, places: [["riverside", "kitchen"], ["hillcrest", "kitchen"]] },
  { name: "Lucy", legalName: "Lucia Ferreira", employment: "casual", contractHours: null, places: [["riverside", "kitchen"]] },
  { name: "Dev", legalName: "Devansh Rao", employment: "casual", contractHours: null, places: [["riverside", "kitchen"]] },
  { name: "Ruby", legalName: "Ruby Collins", employment: "part-time", contractHours: 20, places: [["riverside", "foh"]] },
  { name: "Sam", legalName: "Samuel Okafor", employment: "casual", contractHours: null, places: [["riverside", "foh"]] },
  { name: "Ivy", legalName: "Ivy Lam", employment: "casual", contractHours: null, places: [["riverside", "foh"]] },
  { name: "Noah", legalName: "Noah Fischer", employment: "casual", contractHours: null, places: [["riverside", "foh"], ["bayview", "foh"]] },
  { name: "Oscar", legalName: "Oscar Reyes", employment: "full-time", contractHours: 38, places: [["hillcrest", "kitchen"]] },
  { name: "Hana", legalName: "Hana Yoshida", employment: "casual", contractHours: null, places: [["hillcrest", "kitchen"]] },
  { name: "Felix", legalName: "Felix Wagner", employment: "casual", contractHours: null, places: [["hillcrest", "kitchen"]] },
  { name: "Grace", legalName: "Grace Liu", employment: "part-time", contractHours: 22, places: [["hillcrest", "foh"]] },
  { name: "Leo", legalName: "Leonardo Bianchi", employment: "casual", contractHours: null, places: [["hillcrest", "foh"]] },
  { name: "Maya", legalName: "Maya Haddad", employment: "casual", contractHours: null, places: [["hillcrest", "foh"]] },
  { name: "Jun", legalName: "Jun Park", employment: "full-time", contractHours: 38, places: [["bayview", "kitchen"]] },
  { name: "Elena", legalName: "Elena Popescu", employment: "casual", contractHours: null, places: [["bayview", "kitchen"]] },
  { name: "Marcus", legalName: "Marcus Webb", employment: "casual", contractHours: null, places: [["bayview", "kitchen"]] },
  { name: "Tara", legalName: "Tara Singh", employment: "part-time", contractHours: 25, places: [["bayview", "kitchen"]] },
  { name: "Chloe", legalName: "Chloe Martin", employment: "casual", contractHours: null, places: [["bayview", "foh"]] },
  { name: "Omar", legalName: "Omar Aziz", employment: "casual", contractHours: null, places: [["bayview", "foh"]] },
  { name: "Nina", legalName: "Nina Kowalski", employment: "part-time", contractHours: 20, places: [["bayview", "foh"]] },
];

/** Preferred names of the seeded people at a store, for other mock records. */
export function seedNamesFor(storeId: string): string[] {
  return SEED_PEOPLE.filter((p) => p.places.some(([s]) => s === storeId)).map((p) => p.name);
}

const KITCHEN_PATTERNS: [string, string][] = [
  ["08:00", "16:30"],
  ["09:00", "15:00"],
  ["10:00", "18:30"],
  ["14:00", "21:30"],
  ["16:00", "21:30"],
];
const FOH_PATTERNS: [string, string][] = [
  ["10:30", "15:00"],
  ["11:00", "19:30"],
  ["16:30", "21:30"],
  ["12:00", "17:00"],
];

export function seedRoster(today: string): RosterData {
  const people: Person[] = [];
  const placements: Placement[] = [];
  SEED_PEOPLE.forEach((p, i) => {
    const id = `p${String(i + 1).padStart(2, "0")}`;
    const { places, ...person } = p;
    people.push({ id, ...person });
    for (const [storeId, section] of places) placements.push({ personId: id, storeId, section });
  });

  const shifts: Shift[] = [];
  const thisMonday = mondayOf(today);
  // Last week and this week are filled in; next week is left empty so the
  // "Copy last week" button has something to do.
  for (const monday of [addDays(thisMonday, -7), thisMonday]) {
    for (const place of placements) {
      const person = people.find((x) => x.id === place.personId)!;
      const r = rng(`shift:${monday}:${place.personId}:${place.storeId}`);
      const wanted =
        person.employment === "full-time" ? 5 : person.employment === "part-time" ? 4 : r.int(2, 4);
      const days = weekDates(monday)
        .map((d) => ({ d, k: r.next() }))
        .sort((a, b) => a.k - b.k)
        .slice(0, wanted)
        .map((x) => x.d)
        .sort();
      for (const date of days) {
        const [start, finish] = r.pick(place.section === "kitchen" ? KITCHEN_PATTERNS : FOH_PATTERNS);
        shifts.push({
          id: `s_${monday}_${place.personId}_${place.storeId}_${date}`,
          personId: place.personId,
          storeId: place.storeId,
          section: place.section,
          date,
          start,
          finish,
          breakMin: suggestedBreak(start, finish),
          station: place.section === "kitchen" ? r.pick(KITCHEN_STATIONS) : null,
        });
      }
    }
  }
  // A shared person must not be double-booked on the same day across stores.
  const seen = new Set<string>();
  const deduped = shifts.filter((s) => {
    const key = `${s.personId}:${s.date}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { people, placements, shifts: deduped };
}
