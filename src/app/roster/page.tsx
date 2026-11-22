import type { Metadata } from "next";
import { RosterSplit } from "@/features/roster/roster-split";

export const metadata: Metadata = { title: "Roster & new staff" };

export default function RosterPage() {
  return <RosterSplit />;
}
