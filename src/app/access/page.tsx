import type { Metadata } from "next";
import Link from "next/link";
import { PersonaSwitcher } from "@/components/persona";
import { Card, cx, Page, PageHeader, Pill } from "@/components/ui";
import { ALL_PERMISSIONS, can, PERMISSION_INFO, PERSONAS, type Permission } from "@/lib/access";
import { currentPersona } from "@/lib/session";
import { storeName } from "@/lib/stores";

export const metadata: Metadata = { title: "Role-based access" };

const TRY_IT: { persona: string; steps: { text: string; href: string }[] }[] = [
  {
    persona: "Staff member",
    steps: [
      { text: "Open Supplier ordering — the server refuses the page", href: "/orders" },
      { text: "Open the HACCP report — refused too", href: "/haccp/report" },
      { text: "Open a roster — view only", href: "/roster/kitchen" },
    ],
  },
  {
    persona: "Kitchen manager",
    steps: [
      { text: "Edit the Kitchen roster", href: "/roster/kitchen" },
      { text: "Front-of-house roster is read-only", href: "/roster/foh" },
      { text: "Place an order", href: "/orders" },
      { text: "Open the office queue — owner only", href: "/orders/queue" },
    ],
  },
  {
    persona: "FOH manager",
    steps: [
      { text: "Send a new-hire form link", href: "/roster/onboarding" },
      { text: "A completed form shows status only", href: "/roster/onboarding" },
    ],
  },
];

export default async function AccessPage() {
  const persona = await currentPersona();
  const groups = Array.from(new Set(ALL_PERMISSIONS.map((p) => PERMISSION_INFO[p].group)));

  return (
    <Page width="6xl">
      <PageHeader
        back={{ href: "/", label: "Menu" }}
        title="Role-based access"
        subtitle="Four roles, one policy file. Each page checks the role on the server before rendering, and hides the controls a role can't use."
      />

      {/* grid-cols-1 (minmax(0,1fr)), not the implicit auto column: otherwise
          the matrix's min width stretches the column past a phone screen. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Permission matrix" description="Generated from src/lib/access.ts — the same table the app enforces.">
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Permission
                  </th>
                  {PERSONAS.map((p) => (
                    <th
                      key={p.id}
                      className={cx(
                        "border-b border-slate-200 px-2 py-2 text-center text-xs font-semibold",
                        p.id === persona.id ? "bg-slate-900 text-white" : "text-slate-600",
                      )}
                    >
                      {p.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Group key={group} group={group} currentId={persona.id} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="You're viewing as">
            <PersonaSwitcher compact />
            <p className="mt-3 text-sm font-medium">{persona.label}</p>
            <p className="mt-1 text-sm text-slate-600">{persona.description}</p>
            <p className="mt-3 text-xs text-slate-500">
              Store scope: {persona.storeId ? `${storeName(persona.storeId)} only` : "every store"}
            </p>
          </Card>
          <Card title="Try it">
            <div className="space-y-4 text-sm">
              {TRY_IT.map((t) => (
                <div key={t.persona}>
                  <p className="font-medium">As {t.persona}:</p>
                  <ul className="mt-1 space-y-1">
                    {t.steps.map((s) => (
                      <li key={s.text}>
                        <Link href={s.href} className="text-slate-700 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700">
                          {s.text}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card title="How it's enforced" className="mt-4">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>
            <strong>One policy.</strong> <code className="rounded bg-slate-100 px-1">access.ts</code> lists each role&apos;s permissions and store
            scope. Nothing else decides who can do what.
          </li>
          <li>
            <strong>Server gate.</strong> Each page&apos;s server component reads the session (here, the demo role cookie) and renders a
            “not available” panel instead of the feature, so the data for a locked feature is never sent to the browser.
          </li>
          <li>
            <strong>Hidden controls.</strong> Inside a page, owner-only parts — cash history, the till float, the office queue, a hire&apos;s
            tax and bank details, legal names — are left out rather than greyed, and marked with <Pill tone="violet">🔒 tags</Pill> in this demo.
          </li>
          <li>
            <strong>Store scope.</strong> Managers and staff are bound to one store: the store picker disappears and every query is filtered
            to their store.
          </li>
          <li>
            <strong>Public, token-only page.</strong> The new-hire form needs no account at all; its one-time link is the authorisation and
            stops working once used.
          </li>
        </ol>
        <p className="mt-4 text-xs text-slate-500">
          The real system uses signed session cookies and password logins per tier. This demo has no passwords: picking a role stands in for
          signing in.
        </p>
      </Card>
    </Page>
  );
}

function Group({ group, currentId }: { group: string; currentId: string }) {
  const perms = ALL_PERMISSIONS.filter((p) => PERMISSION_INFO[p].group === group);
  return (
    <>
      <tr>
        <td colSpan={PERSONAS.length + 1} className="bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
          {group}
        </td>
      </tr>
      {perms.map((perm: Permission) => (
        <tr key={perm}>
          <td className="border-b border-slate-100 px-3 py-2 text-slate-700">{PERMISSION_INFO[perm].label}</td>
          {PERSONAS.map((p) => (
            <td key={p.id} className={cx("border-b border-slate-100 px-2 py-2 text-center", p.id === currentId && "bg-slate-50")}>
              {can(p, perm) ? <span className="font-semibold text-green-700">✓</span> : <span className="text-slate-300">—</span>}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
