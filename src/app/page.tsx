import { StoreStatusGrid } from "@/features/home/store-status";
import { MenuCard, Page, Pill, RoleTag } from "@/components/ui";
import { canOpen, PERSONAS, type FeatureKey } from "@/lib/access";
import { todayISO } from "@/lib/dates";
import { currentPersona } from "@/lib/session";
import { STORES } from "@/lib/stores";

const FEATURES: {
  feature: FeatureKey;
  href: string;
  title: string;
  description: string;
}[] = [
  {
    feature: "haccp",
    href: "/haccp",
    title: "HACCP records",
    description: "Fridge & freezer, rice prep, sushi train and display checks, with limits and corrective actions",
  },
  {
    feature: "cash",
    href: "/cash",
    title: "Cash check out",
    description: "End-of-day till count against the POS, with float and receipts",
  },
  {
    feature: "orders",
    href: "/orders",
    title: "Supplier orders",
    description: "Order from the shared catalogue; head office sends each supplier its order",
  },
  {
    feature: "roster",
    href: "/roster",
    title: "Roster & new staff",
    description: "Weekly Kitchen and FOH rosters, and the one-time new staff form",
  },
  {
    feature: "access",
    href: "/access",
    title: "Role-based access",
    description: "Who can see and do what, enforced on the server",
  },
];

export default async function HomePage() {
  const persona = await currentPersona();
  const storeCount = persona.storeId ? 1 : STORES.length;
  return (
    <Page width="4xl">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold">Shop Franchise Store Management System</h1>
        <p className="text-sm text-slate-500">
          {storeCount} store{storeCount === 1 ? "" : "s"} · today is {todayISO()} (Melbourne) · mock data only
        </p>
      </header>

      <div className="mb-4 rounded-2xl bg-white p-5 text-sm text-slate-600 shadow-sm">
        A clean rebuild of the back-office system I built for a multi-store food franchise. No database, no logins and no real people
        or sales figures — pick a role from <strong className="text-slate-900">Viewing as</strong> at the top to see how each screen
        changes. Anything you add stays in this browser.
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => {
          const open = canOpen(persona, f.feature);
          const who = PERSONAS.filter((p) => canOpen(p, f.feature));
          return (
            <MenuCard
              key={f.href}
              href={f.href}
              title={f.title}
              description={f.description}
              muted={!open}
              badge={open ? undefined : <RoleTag>Locked</RoleTag>}
            >
              <div className="mt-3 flex flex-wrap gap-1.5">
                {who.length === PERSONAS.length ? (
                  <Pill>Every role</Pill>
                ) : (
                  who.map((p) => (
                    <Pill key={p.id} tone={p.id === persona.id ? "green" : "neutral"}>
                      {p.short}
                    </Pill>
                  ))
                )}
              </div>
            </MenuCard>
          );
        })}
      </section>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-600">Today at {persona.storeId ? "your store" : "each store"}</h2>
      <StoreStatusGrid />
    </Page>
  );
}
