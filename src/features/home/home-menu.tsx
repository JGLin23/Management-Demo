"use client";

import { todayISO } from "@/lib/dates";
import { dayState } from "@/lib/haccp";
import { storeById } from "@/lib/stores";
import { useDemoData } from "@/components/demo-data";
import { StorePicker, useStoreScope } from "@/components/persona";
import { MenuCard, Pill, type SlotState } from "@/components/ui";

type Key = "haccp" | "cash" | "orders" | "roster" | "access";

const ITEMS: { key: Key; href: string; title: string; description: string }[] = [
  { key: "haccp", href: "/haccp", title: "HACCP records", description: "Staff record the day's checks · head office reads the record book" },
  { key: "cash", href: "/cash", title: "Cash check out", description: "Staff count the till · head office sees the variance" },
  { key: "orders", href: "/orders", title: "Supplier orders", description: "The store orders stock · head office sends it to each supplier" },
  { key: "roster", href: "/roster", title: "Roster & new staff", description: "Managers build the week and send new-hire forms · head office sees it all" },
  { key: "access", href: "/access", title: "Role-based access", description: "Who can see and do what" },
];

/**
 * The home screen, laid out like the production store menu: one column of
 * cards, each with one line of description and at most one status on the
 * right (green done, amber in progress / waiting, otherwise an arrow).
 */
export function HomeMenu() {
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const today = todayISO();

  const state: Partial<Record<Key, SlotState>> = {
    haccp: dayState(store, data.haccp.filter((e) => e.storeId === storeId && e.date === today)),
    cash: data.cash.some((c) => c.storeId === storeId && c.date === today) ? "full" : "none",
  };
  const waiting = data.orders.lines.filter((l) => l.sentAt === null).length;

  return (
    <>
      <header className="mb-6 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">{store.name}</h1>
          <p className="text-sm text-slate-500">{today}</p>
        </div>
        <StorePicker />
      </header>

      <section className="grid gap-4">
        {ITEMS.map((item) => (
          <MenuCard
            key={item.href}
            href={item.href}
            title={item.title}
            description={item.description}
            state={state[item.key]}
            badge={item.key === "orders" && waiting > 0 ? <Pill tone="amber">{waiting} waiting</Pill> : undefined}
          />
        ))}
      </section>

      <p className="mt-6 text-center text-xs text-slate-500">
        Each page shows the store&apos;s screen on the left and head office&apos;s on the right — enter something on one side and watch
        the other update.
      </p>
    </>
  );
}
