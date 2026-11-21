import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Forbidden } from "@/components/forbidden";
import { RosterGrid } from "@/features/roster/roster-grid";
import { canOpen, FEATURE_GATES } from "@/lib/access";
import { isSection, sectionLabel } from "@/lib/roster";
import { currentPersona } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  return { title: isSection(section) ? sectionLabel(section) : "Roster" };
}

export default async function RosterSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const persona = await currentPersona();
  if (!canOpen(persona, "roster")) return <Forbidden persona={persona} need={FEATURE_GATES.roster} title="Roster" />;
  return <RosterGrid section={section} />;
}
