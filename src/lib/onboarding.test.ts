import { describe, expect, it } from "vitest";

import {
  EMPTY_FORM,
  INVITE_DAYS,
  inviteState,
  mask,
  validateAll,
  validateStep,
  type Invite,
  type StaffForm,
} from "./onboarding";

const validStep0: StaffForm = {
  ...EMPTY_FORM,
  firstName: "Alex",
  lastName: "Chen",
  dob: "2000-01-01",
  mobile: "0412 345 678",
  email: "alex@example.test",
  street: "1 Swan St",
  suburb: "Richmond",
  postcode: "3121",
};

describe("step 1: about you", () => {
  it("passes a complete step", () => {
    expect(validateStep(0, validStep0)).toEqual({});
  });

  it("requires the basics", () => {
    const errors = validateStep(0, EMPTY_FORM);
    expect(errors.firstName).toBe("First name is required.");
    expect(errors.lastName).toBeTruthy();
    expect(errors.dob).toBeTruthy();
    expect(errors.postcode).toBeTruthy();
  });

  it("checks the mobile looks Australian", () => {
    expect(validateStep(0, { ...validStep0, mobile: "0412 345 678" }).mobile).toBeUndefined();
    expect(validateStep(0, { ...validStep0, mobile: "0312 345 678" }).mobile).toContain("Australian mobile");
  });

  it("checks the email and postcode shapes", () => {
    expect(validateStep(0, { ...validStep0, email: "alex@nope" }).email).toContain("email address");
    expect(validateStep(0, { ...validStep0, postcode: "300" }).postcode).toBe("Postcodes are 4 digits.");
  });

  it("only checks an emergency phone when one is given", () => {
    expect(validateStep(0, validStep0).emergencyPhone).toBeUndefined();
    expect(validateStep(0, { ...validStep0, emergencyPhone: "123" }).emergencyPhone).toBeTruthy();
  });
});

describe("step 2: work rights and tax", () => {
  it("asks a non-citizen for a visa", () => {
    const errors = validateStep(1, { ...validStep0, citizen: "no", tfn: "12345678" });
    expect(errors.visaType).toBeTruthy();
    expect(errors.visaExpiry).toBeTruthy();
  });

  it("needs a citizen choice", () => {
    expect(validateStep(1, { ...validStep0, citizen: "" }).citizen).toBeTruthy();
  });

  it("accepts an 8 or 9 digit TFN only", () => {
    expect(validateStep(1, { ...validStep0, citizen: "yes", tfn: "12345678" }).tfn).toBeUndefined();
    expect(validateStep(1, { ...validStep0, citizen: "yes", tfn: "123456789" }).tfn).toBeUndefined();
    expect(validateStep(1, { ...validStep0, citizen: "yes", tfn: "1234567" }).tfn).toContain("8 or 9 digits");
  });
});

describe("step 3: super and bank", () => {
  const step2 = {
    ...validStep0,
    superFund: "AustralianSuper",
    superMember: "123456",
    accountName: "Alex Chen",
    bsb: "123-456",
    accountNumber: "12345678",
  };

  it("passes with a 6 digit BSB and a 5–10 digit account", () => {
    expect(validateStep(2, step2)).toEqual({});
  });

  it("rejects a short BSB or a short account number", () => {
    expect(validateStep(2, { ...step2, bsb: "12345" }).bsb).toContain("6 digits");
    expect(validateStep(2, { ...step2, accountNumber: "1234" }).accountNumber).toContain("5–10 digits");
  });
});

describe("signing", () => {
  it("requires the declaration", () => {
    expect(validateStep(3, EMPTY_FORM).declaration).toBeTruthy();
    expect(validateStep(3, { ...EMPTY_FORM, declaration: true }).declaration).toBeUndefined();
  });

  it("re-checks every step on submit", () => {
    const errors = validateAll(EMPTY_FORM);
    expect(Object.keys(errors).length).toBeGreaterThan(10);
    expect(errors.firstName).toBeTruthy();
    expect(errors.superFund).toBeTruthy();
    expect(errors.declaration).toBeTruthy();
  });
});

describe("masking sensitive numbers", () => {
  it("keeps only the last few digits", () => {
    expect(mask("123456789", 3)).toBe("••••••789");
    expect(mask("123 456 789", 3)).toBe("••••••789");
  });

  it("hides everything when the value is short", () => {
    expect(mask("12", 3)).toBe("••");
    expect(mask("", 3)).toBe("");
  });
});

describe("invite links", () => {
  const invite = (status: Invite["status"], expiresOn: string): Invite => ({
    token: "t1",
    storeId: "riverside",
    section: "kitchen",
    preferredName: "Jamie",
    createdAt: "2026-11-20",
    expiresOn,
    createdBy: "owner",
    status,
  });

  it("expires an unopened invite after the window", () => {
    expect(INVITE_DAYS).toBe(7);
    expect(inviteState(invite("pending", "2026-11-27"), "2026-11-27")).toBe("pending");
    expect(inviteState(invite("pending", "2026-11-27"), "2026-11-28")).toBe("expired");
  });

  it("keeps a finished or cancelled invite in its own state", () => {
    expect(inviteState(invite("complete", "2026-11-01"), "2026-12-01")).toBe("complete");
    expect(inviteState(invite("cancelled", "2026-11-01"), "2026-12-01")).toBe("cancelled");
  });
});
