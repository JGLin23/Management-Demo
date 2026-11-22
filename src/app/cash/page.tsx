import type { Metadata } from "next";
import { CashSplit } from "@/features/cash/cash-split";

export const metadata: Metadata = { title: "Cash check out" };

export default function CashPage() {
  return <CashSplit />;
}
