"use client";

import { todayISO } from "@/lib/dates";
import { dayState } from "@/lib/haccp";
import { STORES } from "@/lib/stores";
import { useDemoData } from "@/components/demo-data";
import { usePersona } from "@/components/persona";
import { Pill, stateTone } from "@/components/ui";

/** The dashboard's store grid: one card per store, with today's status pills. */
export function StoreStatusGrid() {
  const persona = usePersona();
  const data = useDemoData();
  const today = todayISO();
  const stores = STORES.filter((s) => persona.storeId === null || s.id === persona.storeId);
  return (
    <section className="grid gap-4 sm:grid-cols-3">
      {stores.map((store) => {
        const haccp = dayState(store, data.haccp.filter((e) => e.storeId === store.id && e.date === today));
        const cash = data.cash.some((c) => c.storeId === store.id && c.date === today) ? "full" : "none";
        const waiting = data.orders.lines.some((l) => l.storeId === store.id && l.sentAt === null);
        return (
          <div key={store.id} className="rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="text-lg font-semibold">{store.name}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill tone={stateTone(haccp)}>{haccp === "full" ? "✓ " : ""}HACCP</Pill>
              <Pill tone={stateTone(cash)}>{cash === "full" ? "✓ " : ""}Cash</Pill>
              <Pill tone={waiting ? "amber" : "neutral"}>Orders</Pill>
              <Pill>Roster</Pill>
            </div>
          </div>
        );
      })}
    </section>
  );
}
