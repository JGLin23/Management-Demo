import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { HaccpToday } from "@/features/haccp/haccp-app";
import { canOpen, FEATURE_GATES } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "HACCP records" };

export default async function HaccpPage() {
  const persona = await currentPersona();
  if (!canOpen(persona, "haccp")) return <Forbidden persona={persona} need={FEATURE_GATES.haccp} title="HACCP records" />;
  return <HaccpToday />;
}
