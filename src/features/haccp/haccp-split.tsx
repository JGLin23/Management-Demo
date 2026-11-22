"use client";

import { SplitView } from "@/components/split-view";
import { HaccpReport, HaccpToday } from "./haccp-app";

export function HaccpSplit() {
  return (
    <SplitView
      title="HACCP records"
      subtitle="Staff record the day's checks on a phone (left); head office reads the record book (right)."
      storeRoles={["staff"]}
      store={() => <HaccpToday />}
      office={() => <HaccpReport />}
    />
  );
}
