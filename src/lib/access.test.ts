import { describe, expect, it } from "vitest";

import { ALL_PERMISSIONS, PERSONAS, can, personaById } from "./access";

const owner = personaById("owner");
const kitchen = personaById("kitchen-manager");
const foh = personaById("foh-manager");
const staff = personaById("staff");

describe("the policy is a single table", () => {
  it("gives the owner every permission", () => {
    expect(owner.permissions).toEqual(ALL_PERMISSIONS);
    expect(owner.storeId).toBeNull();
  });

  it("only uses permissions that exist", () => {
    for (const persona of PERSONAS) {
      for (const permission of persona.permissions) {
        expect(ALL_PERMISSIONS).toContain(permission);
      }
    }
  });

  it("binds every non-owner persona to one store", () => {
    for (const persona of PERSONAS.filter((p) => p.id !== "owner")) {
      expect(persona.storeId).not.toBeNull();
    }
  });
});

describe("who can do what", () => {
  it("lets a staff member record but not read history", () => {
    expect(can(staff, "haccp.record")).toBe(true);
    expect(can(staff, "cash.record")).toBe(true);
    expect(can(staff, "cash.history")).toBe(false);
    expect(can(staff, "roster.edit.kitchen")).toBe(false);
  });

  it("keeps legal names and pay details to the owner", () => {
    expect(can(owner, "roster.legalNames")).toBe(true);
    for (const persona of [kitchen, foh, staff]) {
      expect(can(persona, "roster.legalNames")).toBe(false);
      expect(can(persona, "onboarding.review")).toBe(false);
      expect(can(persona, "stores.all")).toBe(false);
    }
  });

  it("separates the two manager roles", () => {
    expect(can(kitchen, "roster.edit.kitchen")).toBe(true);
    expect(can(kitchen, "roster.edit.foh")).toBe(false);
    expect(can(kitchen, "orders.place")).toBe(true);

    expect(can(foh, "roster.edit.foh")).toBe(true);
    expect(can(foh, "roster.edit.kitchen")).toBe(false);
    expect(can(foh, "orders.place")).toBe(false);
    expect(can(foh, "onboarding.invite")).toBe(true);
  });
});

describe("persona lookup", () => {
  it("falls back to the owner when the id is unknown", () => {
    expect(personaById("nope").id).toBe("owner");
    expect(personaById(undefined).id).toBe("owner");
    expect(personaById(null).id).toBe("owner");
  });

  it("finds a persona by id", () => {
    expect(personaById("staff").short).toBe("Staff");
  });
});
