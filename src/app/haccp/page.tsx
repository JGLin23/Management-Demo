import type { Metadata } from "next";
import { HaccpSplit } from "@/features/haccp/haccp-split";

export const metadata: Metadata = { title: "HACCP records" };

export default function HaccpPage() {
  return <HaccpSplit />;
}
