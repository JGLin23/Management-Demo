"use client";

import { can } from "@/lib/access";
import { addDays, mondayOf, todayISO, weekDates } from "@/lib/dates";
import { inviteState } from "@/lib/onboarding";
import { hoursText, sectionLabel, SECTIONS, shiftMinutes, type Section } from "@/lib/roster";
import { storeName } from "@/lib/stores";
import { useDemoData } from "@/components/demo-data";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { MenuCard, Page, PageHeader, Pill, RoleTag } from "@/components/ui";
import { EDIT_PERMISSION } from "./roster-grid";

export function RosterHub() {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const canInvite = can(persona, "onboarding.invite");
  const invites = data.onboarding.invites.filter((i) => i.storeId === storeId);
  const pending = invites.filter((i) => inviteState(i) === "pending").length;
  const complete = invites.filter((i) => inviteState(i) === "complete").length;

  return (
    <Page width="lg">
      <PageHeader back={{ href: "/", label: "Menu" }} title={storeName(storeId)} subtitle="Roster" actions={<StorePicker />} />
      <section className="grid gap-4">
        {SECTIONS.map((s) => (
          <SectionCard key={s} section={s} storeId={storeId} />
        ))}
        {canInvite ? (
          <MenuCard href="/roster/onboarding" title="New staff form" description="Send a new hire a one-time link to fill in their details">
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill tone={pending ? "amber" : "neutral"}>{pending} pending</Pill>
              <Pill tone={complete ? "green" : "neutral"}>{complete} complete</Pill>
            </div>
          </MenuCard>
        ) : (
          <div className="rounded-2xl bg-slate-50 p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-500">New staff form</h2>
              <RoleTag>Owner &amp; FOH manager</RoleTag>
            </div>
            <p className="mt-1 text-sm text-slate-500">Switch to FOH manager or Owner to send a new hire their form.</p>
          </div>
        )}
      </section>
    </Page>
  );
}

function SectionCard({ section, storeId }: { section: Section; storeId: string }) {
  const persona = usePersona();
  const data = useDemoData();
  const monday = mondayOf(todayISO());
  const inWeek = (m: string) => {
    const d = weekDates(m);
    return data.roster.shifts.filter((s) => s.storeId === storeId && s.section === section && s.date >= d[0] && s.date <= d[6]);
  };
  const people = data.roster.placements.filter((p) => p.storeId === storeId && p.section === section).length;
  const thisWeek = inWeek(monday).reduce((t, s) => t + shiftMinutes(s), 0);
  const nextWeek = inWeek(addDays(monday, 7)).length;
  const mayEdit = can(persona, EDIT_PERMISSION[section]);
  return (
    <MenuCard
      href={`/roster/${section}`}
      title={sectionLabel(section)}
      description={`${people} people · ${hoursText(thisWeek)} this week`}
      badge={mayEdit ? undefined : <Pill>View only</Pill>}
    >
      <div className="mt-3 flex flex-wrap gap-2">
        <Pill tone={nextWeek ? "green" : "amber"}>{nextWeek ? `Next week: ${nextWeek} shifts` : "Next week not rostered"}</Pill>
      </div>
    </MenuCard>
  );
}
