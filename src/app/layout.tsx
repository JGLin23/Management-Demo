import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PersonaProvider } from "@/components/persona";
import { DemoBar, SiteFooter } from "@/components/site-chrome";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = {
  title: {
    default: "Shop Franchise Store Management System · Demo",
    template: "%s · Shop Franchise SMS demo",
  },
  description:
    "Demo of a multi-store franchise management system: HACCP food safety records, cash check-out, supplier ordering, rostering and onboarding, with role-based access. Mock data only.",
  robots: { index: false, follow: false },
  // Shown when the link is shared (LinkedIn, Slack, a CV): name and summary only.
  openGraph: {
    title: "Shop Franchise Store Management System — demo",
    description:
      "Back office for a multi-store food franchise: HACCP records, cash check out, supplier orders, rosters and onboarding, with role-based access. Mock data.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f1f5f9",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const persona = await currentPersona();
  return (
    <html lang="en-AU" className="antialiased">
      <body className="min-h-dvh bg-slate-100 font-sans text-slate-900">
        <PersonaProvider persona={persona}>
          <DemoBar />
          {children}
          <SiteFooter />
        </PersonaProvider>
      </body>
    </html>
  );
}
