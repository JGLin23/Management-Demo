import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { CashToday } from "@/features/cash/cash-app";
import { canOpen, FEATURE_GATES } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "Cash check out" };

export default async function CashPage() {
  const persona = await currentPersona();
  if (!canOpen(persona, "cash")) return <Forbidden persona={persona} need={FEATURE_GATES.cash} title="Cash check out" />;
  return <CashToday />;
}
