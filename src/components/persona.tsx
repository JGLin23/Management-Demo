"use client";

import { createContext, useContext } from "react";
import { PERSONAS, type Persona } from "@/lib/access";
import { STORES } from "@/lib/stores";
import { updateDemo, useDemoData } from "./demo-data";

// The role a screen renders as. Each side of a split view sets its own; the
// menu and other plain pages fall back to head office.
const PersonaContext = createContext<Persona>(PERSONAS[0]);

export function PersonaProvider({ persona, children }: { persona: Persona; children: React.ReactNode }) {
  return <PersonaContext.Provider value={persona}>{children}</PersonaContext.Provider>;
}

export function usePersona(): Persona {
  return useContext(PersonaContext);
}

/**
 * Which store a page is working on. Head office picks one; everyone else is
 * locked to their own store and never sees the picker.
 */
export function useStoreScope(): {
  storeId: string;
  setStoreId: (id: string) => void;
  canSwitch: boolean;
} {
  const persona = usePersona();
  const data = useDemoData();
  if (persona.storeId !== null) {
    return { storeId: persona.storeId, setStoreId: () => {}, canSwitch: false };
  }
  return {
    storeId: data.selectedStoreId,
    setStoreId: (id) => updateDemo((d) => ({ ...d, selectedStoreId: id })),
    canSwitch: true,
  };
}

/**
 * Head office's store switcher, top right of a store page. Store-bound roles
 * never see it: their store is the page title and that's the only one they get.
 */
export function StorePicker() {
  const { storeId, setStoreId, canSwitch } = useStoreScope();
  if (!canSwitch) return null;
  return (
    <select
      aria-label="Switch store"
      value={storeId}
      onChange={(e) => setStoreId(e.target.value)}
      className="max-w-[10rem] rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
    >
      {STORES.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}

/** The current store's name, for page titles. */
export function useStoreName(): string {
  const { storeId } = useStoreScope();
  return STORES.find((s) => s.id === storeId)?.name ?? storeId;
}
