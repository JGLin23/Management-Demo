import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page, PageHeader, Pill } from "@/components/ui";
import { ALL_PERMISSIONS, can, PERMISSION_INFO, PERSONAS, type Permission } from "@/lib/access";
import { storeName } from "@/lib/stores";

export const metadata: Metadata = { title: "Role-based access" };

const SEE_IT: { href: string; title: string; text: string }[] = [
  { href: "/haccp", title: "HACCP records", text: "Staff see today only; head office gets the history report and export." },
  { href: "/cash", title: "Cash check out", text: "Staff see today's count; the monthly variance report and the float are owner-only." },
  { href: "/orders", title: "Supplier orders", text: "The kitchen manager orders stock; only head office can send orders to suppliers." },
  {
    href: "/roster",
    title: "Roster & new staff",
    text: "Switch the store role: each manager edits only their own section, staff read only, and a hire's tax and bank details are owner-only.",
  },
];

export default function AccessPage() {
  const groups = Array.from(new Set(ALL_PERMISSIONS.map((p) => PERMISSION_INFO[p].group)));

  return (
    <Page width="6xl">
      <PageHeader
        back={{ href: "/", label: "Menu" }}
        title="Role-based access"
        subtitle="Four roles, one policy file. Every screen checks it to decide what a role sees and which controls it gets."
      />

      {/* grid-cols-1 (minmax(0,1fr)), not the implicit auto column: otherwise
          the matrix's min width stretches the column past a phone screen. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card title="Permission matrix" description="Generated from src/lib/access.ts — the same table every screen checks.">
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Permission
                  </th>
                  {PERSONAS.map((p) => (
                    <th key={p.id} className="border-b border-slate-200 px-2 py-2 text-center text-xs font-semibold text-slate-600">
                      {p.short}
                      <span className="block font-normal text-slate-400">{p.storeId ? storeName(p.storeId) : "All stores"}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Group key={group} group={group} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="See it side by side" description="Each page shows the store's screen on the left and head office's on the right.">
          <ul className="space-y-3 text-sm">
            {SEE_IT.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="font-medium underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700">
                  {s.title} →
                </Link>
                <p className="text-slate-600">{s.text}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="How it's enforced" className="mt-4">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>
            <strong>One policy.</strong> <code className="rounded bg-slate-100 px-1">access.ts</code> lists each role&apos;s permissions and store
            scope. Nothing else decides who can do what.
          </li>
          <li>
            <strong>Hidden controls.</strong> Owner-only parts — cash history, the till float, sending orders to suppliers, a hire&apos;s tax and
            bank details, legal names — are left out for other roles rather than greyed, and marked with <Pill tone="violet">🔒 tags</Pill> in
            this demo.
          </li>
          <li>
            <strong>Store scope.</strong> Managers and staff are bound to one store: the store picker disappears and every list is filtered to
            their store.
          </li>
          <li>
            <strong>Public, token-only page.</strong> The new-hire form needs no account at all; its one-time link is the authorisation and
            stops working once used.
          </li>
        </ol>
        <p className="mt-4 text-xs text-slate-500">
          The production system also checks the role on the server for every page and every save, against a signed session with password
          logins per tier. This demo has no logins: each side of a page simply renders as one role.
        </p>
      </Card>
    </Page>
  );
}

function Group({ group }: { group: string }) {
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
            <td key={p.id} className="border-b border-slate-100 px-2 py-2 text-center">
              {can(p, perm) ? <span className="font-semibold text-green-700">✓</span> : <span className="text-slate-300">—</span>}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
