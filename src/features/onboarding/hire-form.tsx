"use client";

import Link from "next/link";
import { useState } from "react";
import { nowHM, todayISO } from "@/lib/dates";
import {
  EMPTY_FORM,
  inviteState,
  sampleForm,
  STEPS,
  validateAll,
  validateStep,
  type Errors,
  type StaffForm,
  type Submission,
} from "@/lib/onboarding";
import { newId } from "@/lib/random";
import { sectionLabel, type Person } from "@/lib/roster";
import { storeName } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { buttonCls, Card, cx, Field, inputCls, Notice } from "@/components/ui";

export function HireForm({ token }: { token: string }) {
  const data = useDemoData();
  const invite = data.onboarding.invites.find((i) => i.token === token);
  const [form, setForm] = useState<StaffForm>(EMPTY_FORM);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);

  if (done && invite) {
    return (
      <Shell>
        <Card>
          <p className="text-4xl">🎉</p>
          <h1 className="mt-2 text-xl font-semibold">Thanks, {form.firstName}! You&apos;re all set.</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your details went to head office, and you&apos;re now on the {sectionLabel(invite.section).toLowerCase()} at{" "}
            {storeName(invite.storeId)}. This link has now expired.
          </p>
          <div className="mt-4">
            <Notice tone="blue">
              Demo tip: switch to <strong>Owner</strong> and open Roster → Onboarding to read the submission, or open the{" "}
              {sectionLabel(invite.section)} to find {invite.preferredName || form.firstName} on it.
            </Notice>
          </div>
        </Card>
      </Shell>
    );
  }

  const state = invite ? inviteState(invite) : null;
  if (!invite || state !== "pending") {
    return (
      <Shell>
        <Card>
          <h1 className="text-xl font-semibold">This link isn&apos;t valid any more</h1>
          <p className="mt-2 text-sm text-slate-600">
            {state === "complete"
              ? "This form has already been submitted. Each link can only be used once."
              : state === "expired"
                ? "This link has expired. Ask your manager to send a new one."
                : state === "cancelled"
                  ? "This link was cancelled by the store. Ask your manager for a new one."
                  : "We couldn't find this form. Check you copied the whole link."}
          </p>
          <p className="mt-4 text-xs text-slate-500">
            Demo: links are stored in the browser that made them. Create a new one from{" "}
            <Link href="/roster/onboarding" className="font-medium underline">
              Roster → New staff form
            </Link>
            , or use Reset demo data at the bottom of the page.
          </p>
        </Card>
      </Shell>
    );
  }

  const set = <K extends keyof StaffForm>(key: K, value: StaffForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function next() {
    const e = validateStep(step, form);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => s + 1);
  }

  function submit() {
    const e = validateAll(form);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      const firstBad = STEPS.findIndex((_, i) => Object.keys(validateStep(i, form)).length > 0);
      if (firstBad >= 0) setStep(firstBad);
      return;
    }
    const submission: Submission = {
      ...form,
      token,
      storeId: invite!.storeId,
      submittedAt: `${todayISO()}T${nowHM()}`,
    };
    const legalName = `${form.firstName.trim()} ${form.lastName.trim()}`;
    updateDemo((d) => {
      // The legal name is the identity: an exact match is the same person
      // joining another roster, anything else is somebody new.
      const match = d.roster.people.find((p) => p.legalName.toLowerCase() === legalName.toLowerCase());
      const person: Person = match ?? {
        id: newId("person"),
        name: invite!.preferredName || form.firstName.trim(),
        legalName,
        employment: "casual",
        contractHours: null,
      };
      const alreadyPlaced = d.roster.placements.some(
        (p) => p.personId === person.id && p.storeId === invite!.storeId && p.section === invite!.section,
      );
      return {
        ...d,
        onboarding: {
          invites: d.onboarding.invites.map((i) => (i.token === token ? { ...i, status: "complete" } : i)),
          submissions: [...d.onboarding.submissions.filter((s) => s.token !== token), submission],
        },
        roster: {
          ...d.roster,
          people: match ? d.roster.people : [...d.roster.people, person],
          placements: alreadyPlaced
            ? d.roster.placements
            : [...d.roster.placements, { personId: person.id, storeId: invite!.storeId, section: invite!.section }],
        },
      };
    });
    setDone(true);
  }

  return (
    <Shell>
      <div className="mb-4">
        <p className="text-sm text-slate-500">
          {storeName(invite.storeId)} · {sectionLabel(invite.section)}
        </p>
        <h1 className="text-xl font-semibold">Welcome{invite.preferredName ? `, ${invite.preferredName}` : ""}! Let&apos;s get you set up.</h1>
      </div>
      <div className="mb-4">
        <Notice tone="amber">
          <strong>Demo form.</strong> Don&apos;t type real personal details. Use “Fill with sample data” — it&apos;s all fake, and stays in
          this browser.
        </Notice>
      </div>
      <ol className="mb-4 grid grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <div className={cx("h-1.5 rounded-full", i <= step ? "bg-slate-900" : "bg-slate-200")} />
            <p className={cx("mt-1 text-xs", i === step ? "font-semibold text-slate-900" : "text-slate-500")}>
              {i + 1}. {s.title}
            </p>
          </li>
        ))}
      </ol>
      <Card>
        {step === 0 && <AboutYou form={form} set={set} errors={errors} />}
        {step === 1 && <WorkRights form={form} set={set} errors={errors} />}
        {step === 2 && <SuperBank form={form} set={set} errors={errors} />}
        {step === 3 && <CheckSign form={form} set={set} errors={errors} />}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            className={buttonCls("ghost", "sm")}
            onClick={() => {
              setForm({ ...sampleForm(invite.preferredName), declaration: form.declaration });
              setErrors({});
            }}
          >
            Fill with sample data
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" className={buttonCls("secondary")} onClick={() => setStep((s) => s - 1)}>
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="button" className={buttonCls("primary")} onClick={next}>
                Next
              </button>
            ) : (
              <button type="button" className={buttonCls("primary")} onClick={submit}>
                Submit form
              </button>
            )}
          </div>
        </div>
      </Card>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-lg p-4 pb-12 sm:p-6">
      <p className="mb-3 text-xs text-slate-500">
        Public page — no login. The one-time link itself is the authorisation, and it stops working once the form is submitted.
      </p>
      {children}
    </main>
  );
}

type StepProps = {
  form: StaffForm;
  set: <K extends keyof StaffForm>(key: K, value: StaffForm[K]) => void;
  errors: Errors;
};

function Text({
  k,
  label,
  form,
  set,
  errors,
  type = "text",
  hint,
  className,
  inputMode,
}: StepProps & {
  k: keyof StaffForm;
  label: string;
  type?: string;
  hint?: string;
  className?: string;
  inputMode?: "text" | "numeric" | "tel" | "email";
}) {
  return (
    <Field label={label} error={errors[k]} hint={hint} className={className}>
      <input
        type={type}
        inputMode={inputMode}
        value={String(form[k])}
        onChange={(e) => set(k, e.target.value as never)}
        className={cx(inputCls, errors[k] && "border-red-400")}
      />
    </Field>
  );
}

function AboutYou(p: StepProps) {
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">About you</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Text {...p} k="firstName" label="First name (legal)" />
        <Text {...p} k="lastName" label="Last name (legal)" />
        <Text {...p} k="dob" label="Date of birth" type="date" />
        <Text {...p} k="mobile" label="Mobile" type="tel" inputMode="tel" />
      </div>
      <Text {...p} k="email" label="Email" type="email" inputMode="email" />
      <Text {...p} k="street" label="Street address" />
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Text {...p} k="suburb" label="Suburb" />
        <Text {...p} k="postcode" label="Postcode" inputMode="numeric" />
      </div>
      <fieldset className="rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-medium text-slate-700">Emergency contact (optional)</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Text {...p} k="emergencyName" label="Name" />
          <Text {...p} k="emergencyRelationship" label="Relationship" />
          <Text {...p} k="emergencyPhone" label="Phone" type="tel" inputMode="tel" />
        </div>
      </fieldset>
    </div>
  );
}

function WorkRights(p: StepProps) {
  const { form, set, errors } = p;
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">Work rights & tax</h2>
      <Field label="Are you an Australian citizen or permanent resident?" error={errors.citizen}>
        <div className="mt-2 flex gap-3">
          {(["yes", "no"] as const).map((v) => (
            <label
              key={v}
              className={cx(
                "flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm",
                form.citizen === v ? "border-slate-900 bg-slate-50 font-medium" : "border-slate-300",
              )}
            >
              <input type="radio" name="citizen" checked={form.citizen === v} onChange={() => set("citizen", v)} />
              {v === "yes" ? "Yes" : "No"}
            </label>
          ))}
        </div>
      </Field>
      {form.citizen === "no" && (
        <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <Text {...p} k="visaType" label="Visa type" hint="e.g. Student (500)" />
          <Text {...p} k="visaExpiry" label="Visa expiry" type="month" />
        </div>
      )}
      <Text {...p} k="tfn" label="Tax file number" inputMode="numeric" hint="8 or 9 digits. Demo: use 000 000 000." />
    </div>
  );
}

function SuperBank(p: StepProps) {
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">Super & bank</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Text {...p} k="superFund" label="Super fund name" />
        <Text {...p} k="superMember" label="Member number" />
      </div>
      <Text {...p} k="usi" label="USI (optional)" />
      <hr className="border-slate-100" />
      <Text {...p} k="accountName" label="Account name" />
      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <Text {...p} k="bsb" label="BSB" inputMode="numeric" />
        <Text {...p} k="accountNumber" label="Account number" inputMode="numeric" />
      </div>
    </div>
  );
}

function CheckSign({ form, set, errors }: StepProps) {
  const rows: [string, string][] = [
    ["Name", `${form.firstName} ${form.lastName}`],
    ["Date of birth", form.dob],
    ["Mobile", form.mobile],
    ["Email", form.email],
    ["Address", `${form.street}, ${form.suburb} ${form.postcode}`],
    ["Citizen / PR", form.citizen === "yes" ? "Yes" : form.citizen === "no" ? `No — ${form.visaType}, expires ${form.visaExpiry}` : "—"],
    ["TFN", form.tfn],
    ["Super", `${form.superFund} · ${form.superMember}`],
    ["Bank", `${form.accountName} · ${form.bsb} ${form.accountNumber}`],
  ];
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">Check & sign</h2>
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] gap-2 px-3 py-2">
            <dt className="text-slate-500">{k}</dt>
            <dd className="min-w-0 break-words">{v.trim() || "—"}</dd>
          </div>
        ))}
      </dl>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={form.declaration} onChange={(e) => set("declaration", e.target.checked)} className="mt-0.5 h-4 w-4" />
        <span>I confirm these details are correct. {errors.declaration && <span className="block text-xs font-medium text-red-700">{errors.declaration}</span>}</span>
      </label>
    </div>
  );
}
