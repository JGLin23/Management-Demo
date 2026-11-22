"use client";

// The demo's "database": one object of mock data, seeded from today's date and
// kept in this browser's localStorage so changes survive a reload. Nothing is
// sent to a server. "Reset demo data" throws local changes away and reseeds.
//
// It's an external store read through useSyncExternalStore, so the server
// render and the first client render both use the same seed (no hydration
// mismatch) and the browser's saved copy takes over right after.

import { useSyncExternalStore } from "react";
import { seedCash, type CashLog } from "@/lib/cash";
import { todayISO } from "@/lib/dates";
import { seedHaccp, type HaccpEntry } from "@/lib/haccp";
import { seedOnboarding, type OnboardingData } from "@/lib/onboarding";
import { seedOrders, type OrdersData } from "@/lib/orders";
import { seedRoster, type RosterData } from "@/lib/roster";
import { STORES } from "@/lib/stores";

// Bump when the data's shape changes: older saved copies are then reseeded.
const VERSION = 2;
const STORAGE_KEY = "sfsms-demo:data";

export type DemoData = {
  version: number;
  seededOn: string;
  /** The store head office is currently looking at. */
  selectedStoreId: string;
  haccp: HaccpEntry[];
  cash: CashLog[];
  floats: Record<string, number>;
  orders: OrdersData;
  roster: RosterData;
  onboarding: OnboardingData;
};

export function seedAll(today: string = todayISO()): DemoData {
  const roster = seedRoster(today);
  const onboarding = seedOnboarding(today);
  // The seeded completed form has already put its hire on the roster.
  roster.people.push({
    id: "p_riley",
    name: "Riley",
    legalName: "Riley Example",
    employment: "casual",
    contractHours: null,
  });
  roster.placements.push({ personId: "p_riley", storeId: "riverside", section: "kitchen" });
  return {
    version: VERSION,
    seededOn: today,
    selectedStoreId: STORES[0].id,
    haccp: seedHaccp(today),
    cash: seedCash(today),
    floats: Object.fromEntries(STORES.map((s) => [s.id, s.defaultFloat])),
    orders: seedOrders(today),
    roster,
    onboarding,
  };
}

let current: DemoData | null = null;
let serverSeed: DemoData | null = null;
const listeners = new Set<() => void>();

/** A saved copy is only used if it has this version's shape; else reseed. */
function isDemoData(d: unknown): d is DemoData {
  if (!d || typeof d !== "object") return false;
  const x = d as Partial<DemoData>;
  return (
    x.version === VERSION &&
    typeof x.selectedStoreId === "string" &&
    Array.isArray(x.haccp) &&
    Array.isArray(x.cash) &&
    typeof x.floats === "object" &&
    Array.isArray(x.orders?.lines) &&
    Array.isArray(x.orders?.requests) &&
    Array.isArray(x.orders?.batches) &&
    Array.isArray(x.roster?.people) &&
    Array.isArray(x.roster?.placements) &&
    Array.isArray(x.roster?.shifts) &&
    Array.isArray(x.onboarding?.invites) &&
    Array.isArray(x.onboarding?.submissions)
  );
}

function readSaved(): DemoData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoData;
    return isDemoData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function persist(data: DemoData) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Private mode or storage full: the demo still works, it just forgets.
  }
}

function getSnapshot(): DemoData {
  if (!current) current = readSaved() ?? seedAll();
  return current;
}

function getServerSnapshot(): DemoData {
  const today = todayISO();
  if (!serverSeed || serverSeed.seededOn !== today) serverSeed = seedAll(today);
  return serverSeed;
}

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab (e.g. the hire form opened from a copied link) saved changes.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    current = readSaved() ?? seedAll();
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useDemoData(): DemoData {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function updateDemo(fn: (data: DemoData) => DemoData) {
  current = fn(getSnapshot());
  persist(current);
  emit();
}

export function resetDemo() {
  current = seedAll();
  persist(current);
  emit();
}
