"use client";

import { useState } from "react";
import { can, type Persona } from "@/lib/access";
import { sectionLabel, type Section } from "@/lib/roster";
import { cx } from "@/components/cx";
import { SplitView } from "@/components/split-view";
import { OnboardingApp } from "@/features/onboarding/onboarding-app";
import { EDIT_PERMISSION, RosterGrid } from "./roster-grid";

type Tab = Section | "onboarding";

/** The tabs one role gets: the roster it edits first, then what it may view. */
function tabsFor(persona: Persona): Tab[] {
  const sections: Section[] = (["kitchen", "foh"] as const)
    .slice()
    .sort((a, b) => Number(can(persona, EDIT_PERMISSION[b])) - Number(can(persona, EDIT_PERMISSION[a])));
  return can(persona, "onboarding.invite") ? [...sections, "onboarding"] : sections;
}

function tabLabel(tab: Tab): string {
  return tab === "onboarding" ? "New staff form" : sectionLabel(tab);
}

function RosterTabs({ persona }: { persona: Persona }) {
  const tabs = tabsFor(persona);
  const [tab, setTab] = useState<Tab>(tabs[0]);
  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-1.5 text-sm" aria-label="Roster sections">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            aria-current={t === tab ? "page" : undefined}
            className={cx(
              "rounded-full px-3 py-1.5 font-medium",
              t === tab ? "bg-slate-900 text-white" : "bg-white text-slate-600 shadow-sm hover:bg-slate-50",
            )}
          >
            {tabLabel(t)}
            {t !== "onboarding" && !can(persona, EDIT_PERMISSION[t]) && <span className="ml-1 text-xs opacity-70">(view)</span>}
          </button>
        ))}
      </nav>
      {tab === "onboarding" ? <OnboardingApp /> : <RosterGrid key={tab} section={tab} />}
    </>
  );
}

export function RosterSplit() {
  return (
    <SplitView
      title="Roster & new staff"
      subtitle="A store manager builds their section's week and sends new hires their form (left); head office sees every roster, legal names and submitted forms (right)."
      storeRoles={["kitchen-manager", "foh-manager", "staff"]}
      store={(persona) => <RosterTabs persona={persona} />}
      office={(persona) => <RosterTabs persona={persona} />}
    />
  );
}
