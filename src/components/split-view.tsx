"use client";

import { useState, type ReactNode } from "react";
import { personaById, type Persona, type PersonaId } from "@/lib/access";
import { cx } from "./cx";
import { Embedded, Page, PageHeader } from "./page-shell";
import { PersonaProvider } from "./persona";

/**
 * One feature shown twice, side by side: the store's screen on the left and
 * head office's on the right. Each side renders as its own role, and both
 * read the same demo data, so whatever is entered on the left shows up on
 * the right straight away. The two sides are always visible together: each
 * keeps at least a phone's width, and on a screen too narrow for both the
 * pair scrolls sideways rather than one hiding the other.
 */
export function SplitView({
  title,
  subtitle,
  storeRoles,
  store,
  office,
}: {
  title: string;
  subtitle?: string;
  /** The store-side roles to offer; the first is shown first. */
  storeRoles: PersonaId[];
  store: (persona: Persona) => ReactNode;
  office: (persona: Persona) => ReactNode;
}) {
  const [role, setRole] = useState<PersonaId>(storeRoles[0]);
  const storePersona = personaById(role);
  const owner = personaById("owner");

  return (
    <Page width="wide">
      <PageHeader back={{ href: "/", label: "Menu" }} title={title} subtitle={subtitle} />

      {/* Two columns at every width; each side keeps a phone's width, and
          below that the pair scrolls sideways instead of stacking. */}
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        <div className="grid min-w-[680px] grid-cols-2 items-start gap-4 lg:gap-6">
          <Panel
            heading="Store"
            tone="store"
            persona={storePersona}
            picker={
              storeRoles.length > 1 ? (
                <select
                  aria-label="Store role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as PersonaId)}
                  className="min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm font-medium"
                >
                  {storeRoles.map((id) => (
                    <option key={id} value={id}>
                      {personaById(id).label}
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          >
            {/* Keyed by role so switching role starts that screen fresh. */}
            <div key={role}>{store(storePersona)}</div>
          </Panel>
          <Panel heading="Admin side" tone="admin" persona={owner} hideRole>
            {office(owner)}
          </Panel>
        </div>
      </div>
    </Page>
  );
}

// Each side sits in its own tinted frame — blue for the store, purple for
// admin — so the two read as two separate screens at a glance.
const TONES = {
  store: { frame: "border-sky-200 bg-sky-50/60", bar: "bg-sky-100", dot: "bg-sky-500" },
  admin: { frame: "border-violet-200 bg-violet-50/60", bar: "bg-violet-100", dot: "bg-violet-500" },
} as const;

function Panel({
  heading,
  tone,
  persona,
  picker,
  hideRole = false,
  children,
}: {
  heading: string;
  tone: keyof typeof TONES;
  persona: Persona;
  picker?: ReactNode;
  /** The heading already says who this is; don't repeat the role name. */
  hideRole?: boolean;
  children: ReactNode;
}) {
  const t = TONES[tone];
  return (
    // @container: the screens inside size their layouts to this panel's width
    // (with @md:/@xl: variants), not the window's — the two sit side by side.
    <section className={cx("@container min-w-0 rounded-2xl border-2 p-3", t.frame)} aria-label={`${heading} view`}>
      <div className={cx("mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2", t.bar)}>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className={cx("h-2 w-2 shrink-0 rounded-full", t.dot)} />
          <span className="font-semibold">{heading}</span>
          {!picker && !hideRole && <span className="truncate text-slate-500">{persona.label}</span>}
        </div>
        {picker}
      </div>
      <PersonaProvider persona={persona}>
        <Embedded>{children}</Embedded>
      </PersonaProvider>
    </section>
  );
}
