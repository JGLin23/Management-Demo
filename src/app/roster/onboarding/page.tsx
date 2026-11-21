import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { OnboardingApp } from "@/features/onboarding/onboarding-app";
import { canOpen, FEATURE_GATES } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "New staff form" };

export default async function OnboardingPage() {
  const persona = await currentPersona();
  if (!canOpen(persona, "onboarding")) return <Forbidden persona={persona} need={FEATURE_GATES.onboarding} title="New staff form" />;
  return <OnboardingApp />;
}
