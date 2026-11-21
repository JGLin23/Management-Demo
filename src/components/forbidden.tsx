import Link from "next/link";
import { canAny, PERSONAS, type Permission, type Persona } from "@/lib/access";
import { buttonCls, LockIcon, Page } from "./ui";

/**
 * Rendered by a page's server component in place of the feature when the
 * current role may not open it — the URL is blocked, not just the link hidden.
 * (Production redirects to the login page instead; the demo explains why.)
 */
export function Forbidden({ persona, need, title }: { persona: Persona; need: Permission[]; title: string }) {
  const allowed = PERSONAS.filter((p) => canAny(p, need));
  return (
    <Page width="lg">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-violet-700">
          <LockIcon className="h-5 w-5" />
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Not available to <strong>{persona.label}</strong>. The server checked the role before rendering, so none of this page&apos;s
          data reached the browser.
        </p>
        <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm">
          <p className="font-medium">Roles that can open it</p>
          <ul className="mt-1 list-disc pl-5 text-slate-600">
            {allowed.map((p) => (
              <li key={p.id}>{p.label}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Switch role with “Viewing as” at the top of the page.</p>
        </div>
        <div className="mt-5 flex gap-2">
          <Link href="/" className={buttonCls("secondary")}>
            ← Home
          </Link>
          <Link href="/access" className={buttonCls("primary")}>
            Access matrix
          </Link>
        </div>
      </div>
    </Page>
  );
}
