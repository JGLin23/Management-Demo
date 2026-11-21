"use client";

import { canOpen, PERSONAS, type FeatureKey } from "@/lib/access";
import { todayISO } from "@/lib/dates";
import { dayState } from "@/lib/haccp";
import { storeById } from "@/lib/stores";
import { useDemoData } from "@/components/demo-data";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { LockIcon, MenuCard, Pill, type SlotState } from "@/components/ui";

const ITEMS: { feature: FeatureKey; href: string; title: string; description: string }[] = [
  { feature: "haccp", href: "/haccp", title: "HACCP records", description: "Fridge & freezer, rice prep, sushi train and display checks" },
  { feature: "cash", href: "/cash", title: "Cash check out", description: "End-of-day till count against the POS" },
  { feature: "orders", href: "/orders", title: "Supplier orders", description: "Order stock; head office sends it on to each supplier" },
  { feature: "roster", href: "/roster", title: "Roster & new staff", description: "Kitchen and FOH rosters, and the new staff form" },
  { feature: "access", href: "/access", title: "Role-based access", description: "Who can see and do what" },
];

/**
 * The home screen, laid out like the production store menu: one column of
 * cards, each with one line of description and at most one status on the
 * right (green done, amber in progress / waiting, otherwise an arrow).
 */
export function HomeMenu() {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const today = todayISO();

  const haccp: SlotState = dayState(store, data.haccp.filter((e) => e.storeId === storeId && e.date === today));
  const cash: SlotState = data.cash.some((c) => c.storeId === storeId && c.date === today) ? "full" : "none";
  // Head office works the whole queue; a store sees its own lines.
  const waiting = data.orders.lines.filter((l) => l.sentAt === null && (persona.storeId === null || l.storeId === storeId)).length;

  const state: Partial<Record<FeatureKey, SlotState>> = { haccp, cash };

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
        {ITEMS.map((item) => {
          if (!canOpen(persona, item.feature)) {
            const who = PERSONAS.filter((p) => canOpen(p, item.feature)).map((p) => p.short);
            return (
              <MenuCard
                key={item.href}
                href={item.href}
                title={<span className="text-slate-500">{item.title}</span>}
                description={`${who.join(" and ")} only`}
                muted
                badge={
                  <span className="flex items-center gap-1 text-sm text-slate-400">
                    <LockIcon className="h-4 w-4" />
                    Locked
                  </span>
                }
              />
            );
          }
          return (
            <MenuCard
              key={item.href}
              href={item.href}
              title={item.title}
              description={item.description}
              state={state[item.feature]}
              badge={item.feature === "orders" && waiting > 0 ? <Pill tone="amber">{waiting} waiting</Pill> : undefined}
            />
          );
        })}
      </section>

      <p className="mt-6 text-center text-xs text-slate-500">
        Switch role with <span className="font-medium text-slate-700">Viewing as</span> at the top to see how each screen changes.
      </p>
    </>
  );
}
