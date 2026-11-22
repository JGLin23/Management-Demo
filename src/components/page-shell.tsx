"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { cx } from "./cx";

/**
 * True inside one side of a split view. A screen rendered there drops its
 * own page column and back button: the split page supplies both.
 */
const EmbeddedContext = createContext(false);

export function Embedded({ children }: { children: ReactNode }) {
  return <EmbeddedContext.Provider value={true}>{children}</EmbeddedContext.Provider>;
}

export function useEmbedded(): boolean {
  return useContext(EmbeddedContext);
}

const WIDTHS = {
  lg: "max-w-lg",
  "2xl": "max-w-2xl",
  "4xl": "max-w-4xl",
  "6xl": "max-w-6xl",
  wide: "max-w-[1440px]",
} as const;

/** One page column. Staff forms are narrow (lg); reports are wide (4xl). */
export function Page({ width = "4xl", children }: { width?: keyof typeof WIDTHS; children: ReactNode }) {
  const embedded = useEmbedded();
  if (embedded) return <div className="min-w-0">{children}</div>;
  return <main className={cx("mx-auto w-full p-4 pb-12 sm:p-6", WIDTHS[width])}>{children}</main>;
}

export const backCls =
  "inline-block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50";

/** The page header every screen uses: a back button, the title, one line under it. */
export function PageHeader({
  back,
  title,
  subtitle,
  actions,
}: {
  back?: { href: string; label: string };
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  const embedded = useEmbedded();
  const showBack = back && !embedded;
  return (
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        {showBack && (
          <Link href={back.href} className={backCls}>
            ← {back.label}
          </Link>
        )}
        <h1 className={cx("font-semibold", embedded ? "text-lg" : "text-xl sm:text-2xl", showBack && "mt-2")}>{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-col items-end gap-2">{actions}</div>}
    </header>
  );
}
