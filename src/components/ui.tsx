// Small shared building blocks, styled after the production app: slate-100
// page, white rounded-2xl cards with a soft shadow and no border, slate-900
// primary buttons, outlined secondary buttons, and rounded-full status pills
// (green = done, amber = in progress / waiting, grey = nothing yet).

import Link from "next/link";
import type { ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

const WIDTHS = {
  lg: "max-w-lg",
  "2xl": "max-w-2xl",
  "4xl": "max-w-4xl",
  "6xl": "max-w-6xl",
} as const;

/** One page column. Staff forms are narrow (lg); reports are wide (4xl). */
export function Page({ width = "4xl", children }: { width?: keyof typeof WIDTHS; children: ReactNode }) {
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
  return (
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className={backCls}>
            ← {back.label}
          </Link>
        )}
        <h1 className={cx("text-xl font-semibold sm:text-2xl", back && "mt-2")}>{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-col items-end gap-2">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("rounded-2xl bg-white p-5 shadow-sm", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="font-semibold">{title}</h2>}
            {description && <p className="text-xs text-slate-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export type SlotState = "none" | "partial" | "full";

/** A whole card that is a link, as on the dashboard and the store menu. */
export function MenuCard({
  href,
  title,
  description,
  state = "none",
  badge,
  children,
  muted = false,
}: {
  href: string;
  title: ReactNode;
  description?: ReactNode;
  state?: SlotState;
  badge?: ReactNode;
  children?: ReactNode;
  muted?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cx(
        "block rounded-2xl p-5 shadow-sm transition-shadow hover:shadow-md",
        state === "full" ? "bg-green-50 ring-1 ring-green-300" : state === "partial" ? "bg-amber-50 ring-1 ring-amber-300" : "bg-white",
        muted && "bg-slate-50 opacity-80",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {badge ??
          (state === "full" ? (
            <Pill tone="green">✓ Done</Pill>
          ) : state === "partial" ? (
            <Pill tone="amber">In progress</Pill>
          ) : (
            <span aria-hidden className="text-slate-400">
              →
            </span>
          ))}
      </div>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      {children}
    </Link>
  );
}

export type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "violet";

const TONES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600",
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
  blue: "bg-sky-100 text-sky-800",
  violet: "bg-violet-100 text-violet-800",
};

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone])}>
      {children}
    </span>
  );
}

export function stateTone(state: SlotState): Tone {
  return state === "full" ? "green" : state === "partial" ? "amber" : "neutral";
}

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "export";

const BUTTONS: Record<ButtonVariant, string> = {
  primary: "bg-slate-900 text-white hover:bg-slate-700 disabled:opacity-60",
  secondary: "border border-slate-300 bg-white hover:bg-slate-50 disabled:text-slate-400 disabled:hover:bg-white",
  danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  ghost: "text-slate-600 hover:bg-slate-100",
  export: "bg-green-700 text-white hover:bg-green-600 disabled:opacity-60",
};

export function buttonCls(variant: ButtonVariant = "primary", size: "sm" | "md" | "lg" = "md"): string {
  return cx(
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium disabled:cursor-not-allowed",
    size === "sm" ? "px-3 py-1.5 text-sm" : size === "lg" ? "px-4 py-3" : "px-4 py-2 text-sm",
    BUTTONS[variant],
  );
}

export const inputCls =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:bg-slate-100";

export const selectCls = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="text-sm font-medium">{label}</span>
      {hint && !error && <span className="block text-xs text-slate-500">{hint}</span>}
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}
    </label>
  );
}

/** Read-only computed value, shown in a box the same size as an input. */
export function Readout({ label, children, tone }: { label: ReactNode; children: ReactNode; tone?: "green" | "red" | "muted" }) {
  return (
    <div>
      <span className="text-sm font-medium">{label}</span>
      <div
        className={cx(
          "mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium",
          tone === "green" ? "text-green-700" : tone === "red" ? "text-red-700" : tone === "muted" ? "text-slate-400" : "text-slate-700",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Notice({
  tone = "blue",
  children,
}: {
  tone?: "blue" | "amber" | "red" | "green";
  children: ReactNode;
}) {
  const cls = {
    blue: "bg-sky-100 text-sky-900",
    amber: "bg-amber-100 text-amber-900",
    red: "bg-red-100 text-red-800",
    green: "bg-green-100 text-green-800",
  }[tone];
  return <div className={cx("rounded-lg px-4 py-3 text-sm", cls)}>{children}</div>;
}

/** Demo-only marker on a control or panel that only some roles get. */
export function RoleTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">
      <LockIcon className="h-3 w-3" />
      {children}
    </span>
  );
}

export function LockIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** A table inside a Card: bleeds to the card's edges and scrolls sideways. */
export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-max text-sm">{children}</table>
    </div>
  );
}

/** A table that is its own white card, as on the report pages. */
export function TableCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}

export const thCls = "whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-500";
export const tdCls = "border-b border-slate-100 px-3 py-2 align-top";
