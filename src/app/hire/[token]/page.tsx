import type { Metadata } from "next";
import { HireForm } from "@/features/onboarding/hire-form";

export const metadata: Metadata = { title: "New staff form" };

// Deliberately no role check: a new hire has no account. The token in the
// URL is the whole authorisation, checked against the invite inside.
export default async function HirePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <HireForm token={token} />;
}
