import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoBar, SiteFooter } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: {
    default: "Shop Management System · Demo",
    template: "%s · Shop Management System demo",
  },
  description:
    "Demo of a multi-store shop management system: HACCP food safety records, cash check-out, supplier ordering, rostering and onboarding, with role-based access. Mock data only.",
  robots: { index: false, follow: false },
  // Shown when the link is shared (LinkedIn, Slack, a CV): name and summary only.
  openGraph: {
    title: "Shop Management System — demo",
    description:
      "Back office for a multi-store food business: HACCP records, cash check out, supplier orders, rosters and onboarding, with role-based access. Mock data.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f1f5f9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className="antialiased">
      <body className="min-h-dvh bg-slate-100 font-sans text-slate-900">
        <DemoBar />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
