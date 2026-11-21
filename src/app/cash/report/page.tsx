import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { CashReport } from "@/features/cash/cash-app";
import { can } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "Check cash report" };

export default async function CashReportPage() {
  const persona = await currentPersona();
  if (!can(persona, "cash.history")) return <Forbidden persona={persona} need={["cash.history"]} title="Check cash report" />;
  return <CashReport />;
}
