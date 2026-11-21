import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { RosterHub } from "@/features/roster/roster-hub";
import { canOpen, FEATURE_GATES } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "Roster" };

export default async function RosterPage() {
  const persona = await currentPersona();
  if (!canOpen(persona, "roster")) return <Forbidden persona={persona} need={FEATURE_GATES.roster} title="Roster" />;
  return <RosterHub />;
}
