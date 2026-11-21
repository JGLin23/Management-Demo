import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { HaccpReport } from "@/features/haccp/haccp-app";
import { can } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "HACCP report" };

export default async function HaccpReportPage() {
  const persona = await currentPersona();
  if (!can(persona, "haccp.history")) return <Forbidden persona={persona} need={["haccp.history"]} title="HACCP report" />;
  return <HaccpReport />;
}
