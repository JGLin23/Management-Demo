"use client";

import { SplitView } from "@/components/split-view";
import { CashReport, CashToday } from "./cash-app";

export function CashSplit() {
  return (
    <SplitView
      title="Cash check out"
      subtitle="Staff count the till at close (left); head office sees every day's variance and sets the float (right)."
      storeRoles={["staff"]}
      store={() => <CashToday />}
      office={() => <CashReport />}
    />
  );
}
