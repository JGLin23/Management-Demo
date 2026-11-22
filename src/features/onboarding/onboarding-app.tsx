"use client";

import { useState } from "react";
import { can } from "@/lib/access";
import { addDays, longDate, shortDate, todayISO, nowHM } from "@/lib/dates";
import { INVITE_DAYS, inviteState, mask, type Invite, type InviteState, type Submission } from "@/lib/onboarding";
import { sectionLabel, SECTIONS, type Section } from "@/lib/roster";
import { newId } from "@/lib/random";
import { storeName } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { Modal } from "@/components/modal";
import { buttonCls, Card, cx, Field, inputCls, Notice, Page, PageHeader, Pill, RoleTag, type Tone } from "@/components/ui";

const STATE_PILL: Record<InviteState, { tone: Tone; label: string }> = {
  pending: { tone: "amber", label: "Waiting on hire" },
  complete: { tone: "green", label: "Complete" },
  expired: { tone: "neutral", label: "Expired" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

function hireUrl(token: string): string {
  return `${window.location.origin}/hire/${token}`;
}

export function OnboardingApp() {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const canReview = can(persona, "onboarding.review");
  const [viewing, setViewing] = useState<string | null>(null);
  const today = todayISO();

  const invites = data.onboarding.invites
    .filter((i) => i.storeId === storeId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const submission = viewing ? data.onboarding.submissions.find((s) => s.token === viewing) : undefined;

  return (
    <Page width="2xl">
      <PageHeader
        back={{ href: "/roster", label: "Roster" }}
        title="New staff form"
        subtitle={`${storeName(storeId)} · the hire fills it in themselves, no account needed`}
        actions={<StorePicker />}
      />
      <div className="grid gap-4">
        <NewInvite storeId={storeId} />
        <Card title="Forms sent" description={`Links last ${INVITE_DAYS} days and stop working once used`}>
          {invites.length === 0 ? (
            <p className="text-sm text-slate-500">No forms sent from this store yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {invites.map((invite) => (
                <InviteRow
                  key={invite.token}
                  invite={invite}
                  today={today}
                  canReview={canReview}
                  onView={() => setViewing(invite.token)}
                />
              ))}
            </ul>
          )}
          {!canReview && (
            <div className="mt-4">
              <Notice tone="blue">
                As {persona.short} you can see whether a form came back, but not what&apos;s in it. Tax, super and bank details are{" "}
                <strong>owner only</strong>.
              </Notice>
            </div>
          )}
        </Card>
      </div>
      {submission && canReview && <SubmissionView submission={submission} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function NewInvite({ storeId }: { storeId: string }) {
  const persona = usePersona();
  const [name, setName] = useState("");
  const [section, setSection] = useState<Section>("foh");
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function create(e: React.FormEvent) {
    e.preventDefault();
    const today = todayISO();
    const token = newId("hire").replace("hire_", "");
    const invite: Invite = {
      token,
      storeId,
      section,
      preferredName: name.trim(),
      createdAt: `${today}T${nowHM()}`,
      expiresOn: addDays(today, INVITE_DAYS - 1),
      createdBy: persona.short,
      status: "pending",
    };
    updateDemo((d) => ({ ...d, onboarding: { ...d.onboarding, invites: [...d.onboarding.invites, invite] } }));
    setCreated(token);
    setCopied(false);
    setName("");
  }

  return (
    <Card title="Send a form to a new employee">
      <form onSubmit={create} className="grid gap-4 @md:grid-cols-[1fr_1fr_auto] @md:items-end">
        <Field label="Please enter name" hint="What the store calls them — shown on the roster">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="e.g. Jess" />
        </Field>
        <Field label="Roster" hint="Which roster they join when they submit">
          <select value={section} onChange={(e) => setSection(e.target.value as Section)} className={inputCls}>
            {SECTIONS.map((s) => (
              <option key={s} value={s}>
                {s === "kitchen" ? "Kitchen" : "FOH"}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" className={buttonCls("primary")}>
          Create link
        </button>
      </form>
      {created && (
        <div className="mt-4 rounded-lg bg-green-100 p-4 text-sm text-green-800">
          <p className="font-medium">✓ Link ready — send it to the new employee</p>
          <p className="mt-2 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-700">{hireUrl(created)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonCls("secondary", "sm")}
              onClick={() => {
                navigator.clipboard?.writeText(hireUrl(created)).then(() => setCopied(true), () => setCopied(false));
              }}
            >
              {copied ? "✓ Copied" : "Copy link"}
            </button>
            <a href={`/hire/${created}`} target="_blank" rel="noreferrer" className={buttonCls("primary", "sm")}>
              Open the form as the hire ↗
            </a>
          </div>
          <p className="mt-2 text-xs">Demo: the link only works in this browser, because the data lives here.</p>
        </div>
      )}
    </Card>
  );
}

function InviteRow({ invite, today, canReview, onView }: { invite: Invite; today: string; canReview: boolean; onView: () => void }) {
  const state = inviteState(invite, today);
  const pill = STATE_PILL[state];
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">
          {invite.preferredName || "New employee"} <span className="text-sm font-normal text-slate-500">· {sectionLabel(invite.section)}</span>
        </p>
        <p className="text-xs text-slate-500">
          Sent {shortDate(invite.createdAt.slice(0, 10))} by {invite.createdBy}
          {state === "pending" && ` · expires ${shortDate(invite.expiresOn)}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={pill.tone}>{pill.label}</Pill>
        {state === "pending" && (
          <>
            <a href={`/hire/${invite.token}`} target="_blank" rel="noreferrer" className={buttonCls("secondary", "sm")}>
              Open ↗
            </a>
            <button
              type="button"
              className={buttonCls("ghost", "sm")}
              onClick={() =>
                updateDemo((d) => ({
                  ...d,
                  onboarding: {
                    ...d.onboarding,
                    invites: d.onboarding.invites.map((i) => (i.token === invite.token ? { ...i, status: "cancelled" } : i)),
                  },
                }))
              }
            >
              Cancel
            </button>
          </>
        )}
        {state === "complete" &&
          (canReview ? (
            <button type="button" className={buttonCls("primary", "sm")} onClick={onView}>
              View details
            </button>
          ) : (
            <RoleTag>Details: owner only</RoleTag>
          ))}
      </div>
    </li>
  );
}

function SubmissionView({ submission, onClose }: { submission: Submission; onClose: () => void }) {
  const [reveal, setReveal] = useState(false);
  const s = submission;
  const secret = (v: string) => (reveal ? v : mask(v));
  const rows: [string, string][] = [
    ["First name", s.firstName],
    ["Last name", s.lastName],
    ["Date of birth", s.dob ? longDate(s.dob) : "—"],
    ["Mobile", s.mobile],
    ["Email", s.email],
    ["Address", `${s.street}, ${s.suburb} ${s.postcode}`],
    ["Emergency contact", s.emergencyName ? `${s.emergencyName} (${s.emergencyRelationship || "—"}) ${s.emergencyPhone}` : "—"],
    ["Citizen / PR", s.citizen === "yes" ? "Yes" : "No"],
    ...(s.citizen === "no" ? ([["Visa", `${s.visaType}, expires ${s.visaExpiry}`]] as [string, string][]) : []),
    ["Tax file number", secret(s.tfn)],
    ["Super fund", `${s.superFund} · member ${s.superMember}${s.usi ? ` · USI ${s.usi}` : ""}`],
    ["Account name", s.accountName],
    ["BSB", secret(s.bsb)],
    ["Account number", secret(s.accountNumber)],
  ];
  return (
    <Modal title={`${s.firstName} ${s.lastName}`} onClose={onClose}>
      <p className="-mt-2 mb-3 text-xs text-slate-500">
        Submitted {shortDate(s.submittedAt.slice(0, 10))} at {s.submittedAt.slice(11, 16)} · {storeName(s.storeId)} · sample data
      </p>
      <dl className="max-h-[55vh] divide-y divide-slate-100 overflow-auto text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[130px_1fr] gap-2 py-1.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className={cx("min-w-0 break-words", /•/.test(v) && "font-mono tracking-wider")}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button
          type="button"
          className={buttonCls("danger")}
          onClick={() => {
            if (!window.confirm("Delete this submission? The person stays on the roster.")) return;
            updateDemo((d) => ({
              ...d,
              onboarding: { ...d.onboarding, submissions: d.onboarding.submissions.filter((x) => x.token !== s.token) },
            }));
            onClose();
          }}
        >
          Delete submission
        </button>
        <button type="button" className={buttonCls("secondary")} onClick={() => setReveal((r) => !r)}>
          {reveal ? "Hide numbers" : "Reveal numbers"}
        </button>
      </div>
    </Modal>
  );
}
