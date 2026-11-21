// New-staff onboarding. A manager creates a one-time link for a hire, picking
// which roster they'll join; the hire fills in the four-step form at
// /hire/<token> with no login (the token is the whole authorisation); on
// submit the link dies, the details reach head office, and the person is put
// on the roster.
//
// Managers only ever see whether a link came back. Reading what was
// submitted — tax file number, super, bank — is owner-only.
//
// This is a demo: nothing typed into the form leaves the browser, and the
// seeded "submission" is invented. Don't type real personal details.

import { addDays, todayISO } from "./dates";
import type { Section } from "./roster";

export const INVITE_DAYS = 7;

export type Invite = {
  token: string;
  storeId: string;
  section: Section;
  /** What the manager calls the hire; becomes their roster name. */
  preferredName: string;
  createdAt: string;
  expiresOn: string;
  createdBy: string;
  status: "pending" | "complete" | "cancelled";
};

export type InviteState = "pending" | "complete" | "cancelled" | "expired";

export function inviteState(invite: Invite, today: string = todayISO()): InviteState {
  if (invite.status !== "pending") return invite.status;
  return today > invite.expiresOn ? "expired" : "pending";
}

export type StaffForm = {
  firstName: string;
  lastName: string;
  dob: string;
  mobile: string;
  email: string;
  street: string;
  suburb: string;
  postcode: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  citizen: "" | "yes" | "no";
  visaType: string;
  visaExpiry: string;
  tfn: string;
  superFund: string;
  superMember: string;
  usi: string;
  accountName: string;
  bsb: string;
  accountNumber: string;
  declaration: boolean;
};

export type Submission = StaffForm & {
  token: string;
  storeId: string;
  submittedAt: string;
};

export const EMPTY_FORM: StaffForm = {
  firstName: "",
  lastName: "",
  dob: "",
  mobile: "",
  email: "",
  street: "",
  suburb: "",
  postcode: "",
  emergencyName: "",
  emergencyRelationship: "",
  emergencyPhone: "",
  citizen: "",
  visaType: "",
  visaExpiry: "",
  tfn: "",
  superFund: "",
  superMember: "",
  usi: "",
  accountName: "",
  bsb: "",
  accountNumber: "",
  declaration: false,
};

/** Obviously fake values for the "Fill with sample data" button. */
export function sampleForm(preferredName: string): StaffForm {
  const first = preferredName.trim().split(/\s+/)[0] || "Jamie";
  return {
    firstName: first,
    lastName: "Sample",
    dob: "2001-04-12",
    mobile: "0400 000 123",
    email: `${first.toLowerCase()}.sample@example.com`,
    street: "1 Example Street",
    suburb: "Demoville",
    postcode: "3000",
    emergencyName: "Alex Sample",
    emergencyRelationship: "Sibling",
    emergencyPhone: "0400 000 456",
    citizen: "no",
    visaType: "Working holiday (417)",
    visaExpiry: "2027-12",
    tfn: "000 000 000",
    superFund: "Example Super Fund",
    superMember: "DEMO123456",
    usi: "",
    accountName: `${first} Sample`,
    bsb: "000-000",
    accountNumber: "12345678",
    declaration: false,
  };
}

export const STEPS = [
  { key: "about", title: "About you" },
  { key: "work", title: "Work rights & tax" },
  { key: "bank", title: "Super & bank" },
  { key: "sign", title: "Check & sign" },
] as const;

export type Errors = Partial<Record<keyof StaffForm, string>>;

const digits = (s: string) => s.replace(/\D/g, "");

export function validateStep(step: number, f: StaffForm): Errors {
  const e: Errors = {};
  const need = (k: keyof StaffForm, label: string) => {
    if (String(f[k]).trim() === "") e[k] = `${label} is required.`;
  };
  if (step === 0) {
    need("firstName", "First name");
    need("lastName", "Last name");
    need("dob", "Date of birth");
    need("mobile", "Mobile");
    need("email", "Email");
    need("street", "Street address");
    need("suburb", "Suburb");
    need("postcode", "Postcode");
    if (f.mobile && !/^04\d{8}$/.test(digits(f.mobile))) e.mobile = "Use an Australian mobile, e.g. 0412 345 678.";
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "That doesn't look like an email address.";
    if (f.postcode && !/^\d{4}$/.test(f.postcode.trim())) e.postcode = "Postcodes are 4 digits.";
    if (f.emergencyPhone && digits(f.emergencyPhone).length < 8) e.emergencyPhone = "Check the phone number.";
  }
  if (step === 1) {
    if (f.citizen === "") e.citizen = "Please choose one.";
    if (f.citizen === "no") {
      need("visaType", "Visa type");
      need("visaExpiry", "Visa expiry");
    }
    need("tfn", "Tax file number");
    if (f.tfn && ![8, 9].includes(digits(f.tfn).length)) e.tfn = "A TFN has 8 or 9 digits.";
  }
  if (step === 2) {
    need("superFund", "Super fund");
    need("superMember", "Member number");
    need("accountName", "Account name");
    need("bsb", "BSB");
    need("accountNumber", "Account number");
    if (f.bsb && digits(f.bsb).length !== 6) e.bsb = "A BSB has 6 digits.";
    if (f.accountNumber && !/^\d{5,10}$/.test(digits(f.accountNumber))) e.accountNumber = "Account numbers are 5–10 digits.";
  }
  if (step === 3) {
    if (!f.declaration) e.declaration = "Please confirm the declaration.";
  }
  return e;
}

/** The whole form, re-checked on submit so a skipped step can't slip through. */
export function validateAll(f: StaffForm): Errors {
  return STEPS.reduce<Errors>((acc, _, i) => ({ ...acc, ...validateStep(i, f) }), {});
}

/** Show only the last few characters of a sensitive number. */
export function mask(value: string, keep = 3): string {
  const d = digits(value);
  if (d.length <= keep) return "•".repeat(d.length);
  return `${"•".repeat(d.length - keep)}${d.slice(-keep)}`;
}

export type OnboardingData = { invites: Invite[]; submissions: Submission[] };

export function seedOnboarding(today: string = todayISO()): OnboardingData {
  const invites: Invite[] = [
    {
      token: "demo-pending-riverside",
      storeId: "riverside",
      section: "foh",
      preferredName: "Jamie",
      createdAt: `${addDays(today, -1)}T15:20`,
      expiresOn: addDays(today, INVITE_DAYS - 1),
      createdBy: "FOH manager",
      status: "pending",
    },
    {
      token: "demo-complete-riverside",
      storeId: "riverside",
      section: "kitchen",
      preferredName: "Riley",
      createdAt: `${addDays(today, -6)}T11:05`,
      expiresOn: addDays(today, 1),
      createdBy: "FOH manager",
      status: "complete",
    },
    {
      token: "demo-expired-bayview",
      storeId: "bayview",
      section: "foh",
      preferredName: "Sasha",
      createdAt: `${addDays(today, -12)}T10:00`,
      expiresOn: addDays(today, -5),
      createdBy: "Owner",
      status: "pending",
    },
  ];
  const submissions: Submission[] = [
    {
      ...sampleForm("Riley"),
      lastName: "Example",
      email: "riley.example@example.com",
      accountName: "Riley Example",
      citizen: "yes",
      visaType: "",
      visaExpiry: "",
      declaration: true,
      token: "demo-complete-riverside",
      storeId: "riverside",
      submittedAt: `${addDays(today, -4)}T19:42`,
    },
  ];
  return { invites, submissions };
}
