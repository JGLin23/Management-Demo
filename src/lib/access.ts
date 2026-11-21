// Role-based access: who may do what. This file is the whole policy. Pages
// check it on the server before rendering (so a hidden link is also a blocked
// URL), and client components check the same function to hide controls the
// current role can't use. There are no passwords in this demo: a "persona"
// stands in for a signed-in account and is chosen from the switcher.

export type Permission =
  | "haccp.record"
  | "haccp.history"
  | "cash.record"
  | "cash.history"
  | "cash.settings"
  | "orders.place"
  | "orders.dispatch"
  | "roster.view"
  | "roster.edit.kitchen"
  | "roster.edit.foh"
  | "roster.legalNames"
  | "onboarding.invite"
  | "onboarding.review"
  | "stores.all";

export type PersonaId = "owner" | "kitchen-manager" | "foh-manager" | "staff";

export type Persona = {
  id: PersonaId;
  label: string;
  short: string;
  description: string;
  /** null = every store (head office). */
  storeId: string | null;
  permissions: Permission[];
};

export const PERMISSION_INFO: Record<
  Permission,
  { label: string; group: string }
> = {
  "stores.all": { label: "See and switch between every store", group: "General" },
  "haccp.record": { label: "Fill in today's food safety checks", group: "HACCP records" },
  "haccp.history": { label: "View past days and export the record book", group: "HACCP records" },
  "cash.record": { label: "Submit today's cash check-out", group: "Cash check-out" },
  "cash.history": { label: "Monthly cash report and variance history", group: "Cash check-out" },
  "cash.settings": { label: "Change a store's till float", group: "Cash check-out" },
  "orders.place": { label: "Place a supplier order for the store", group: "Supplier ordering" },
  "orders.dispatch": { label: "Review the office queue and send orders to suppliers", group: "Supplier ordering" },
  "roster.view": { label: "View the weekly roster (read-only)", group: "Rostering & onboarding" },
  "roster.edit.kitchen": { label: "Edit the Kitchen roster", group: "Rostering & onboarding" },
  "roster.edit.foh": { label: "Edit the Front-of-house roster", group: "Rostering & onboarding" },
  "roster.legalNames": { label: "See staff legal names", group: "Rostering & onboarding" },
  "onboarding.invite": { label: "Send a new-staff form link and see if it came back", group: "Rostering & onboarding" },
  "onboarding.review": { label: "Read a submitted form (tax, super, bank) and delete it", group: "Rostering & onboarding" },
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_INFO) as Permission[];

export const PERSONAS: Persona[] = [
  {
    id: "owner",
    label: "Owner (head office)",
    short: "Owner",
    description:
      "Runs the business. Every store, every report, and the only role that sees private staff details.",
    storeId: null,
    permissions: ALL_PERMISSIONS,
  },
  {
    id: "kitchen-manager",
    label: "Kitchen manager · Riverside",
    short: "Kitchen manager",
    description:
      "Bound to one store. Orders stock and runs the kitchen roster, but has no front-of-house access.",
    storeId: "riverside",
    permissions: [
      "haccp.record",
      "haccp.history",
      "cash.record",
      "orders.place",
      "roster.view",
      "roster.edit.kitchen",
    ],
  },
  {
    id: "foh-manager",
    label: "FOH manager · Riverside",
    short: "FOH manager",
    description:
      "Bound to one store. Runs the front-of-house roster and sends new hires their form, but can't order stock or read what a hire submitted.",
    storeId: "riverside",
    permissions: [
      "haccp.record",
      "haccp.history",
      "cash.record",
      "roster.view",
      "roster.edit.foh",
      "onboarding.invite",
    ],
  },
  {
    id: "staff",
    label: "Staff member · Riverside",
    short: "Staff",
    description:
      "Fills in the day's checks and the till count for their own store. Sees today only, and the roster read-only.",
    storeId: "riverside",
    permissions: ["haccp.record", "cash.record", "roster.view"],
  },
];

export const DEFAULT_PERSONA: PersonaId = "owner";
export const PERSONA_COOKIE = "sfsms_demo_persona";

export function isPersonaId(value: unknown): value is PersonaId {
  return PERSONAS.some((p) => p.id === value);
}

export function personaById(id: string | undefined | null): Persona {
  return PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
}

export function can(persona: Persona, permission: Permission): boolean {
  return persona.permissions.includes(permission);
}

export function canAny(persona: Persona, permissions: Permission[]): boolean {
  return permissions.some((p) => can(persona, p));
}

/** Stores this persona may act on: all of them for head office, else one. */
export function storesFor(persona: Persona, allStoreIds: string[]): string[] {
  return persona.storeId === null ? allStoreIds : [persona.storeId];
}

/** Each top-level feature and the permissions that open it. */
export type FeatureKey = "haccp" | "cash" | "orders" | "roster" | "onboarding" | "access";

export const FEATURE_GATES: Record<FeatureKey, Permission[]> = {
  haccp: ["haccp.record"],
  cash: ["cash.record"],
  orders: ["orders.place", "orders.dispatch"],
  roster: ["roster.view"],
  onboarding: ["onboarding.invite"],
  access: [],
};

export function canOpen(persona: Persona, feature: FeatureKey): boolean {
  const need = FEATURE_GATES[feature];
  return need.length === 0 || canAny(persona, need);
}
