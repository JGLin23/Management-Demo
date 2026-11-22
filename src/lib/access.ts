// Role-based access: who may do what. This file is the whole policy, and every
// screen checks it to decide what a role sees and which controls it gets.
// There are no logins in this demo: a "persona" stands in for a signed-in
// account, and each side of a split page renders as one (store on the left,
// head office on the right). The production system enforces the same rules
// on the server as well, against a real session.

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

export function personaById(id: string | undefined | null): Persona {
  return PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
}

export function can(persona: Persona, permission: Permission): boolean {
  return persona.permissions.includes(permission);
}
