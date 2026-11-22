"use client";

import Link from "next/link";
import { resetDemo } from "./demo-data";

/**
 * A thin strip with the product name. Like production there's no global nav —
 * you move around through the menu cards and ← back buttons.
 */
export function DemoBar() {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2 text-sm">
          <span className="font-semibold">Shop Management System</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Demo</span>
        </Link>
        <p className="hidden text-xs text-slate-500 sm:block">Store view on the left · admin side on the right</p>
      </div>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-xs text-slate-500 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p>Portfolio demo. All stores, people and figures are invented; changes are saved only in this browser.</p>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Reset all demo data in this browser back to the starting sample?")) resetDemo();
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset demo data
        </button>
      </div>
    </footer>
  );
}
