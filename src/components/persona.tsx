"use client";

import { createContext, useContext, useTransition } from "react";
import { useRouter } from "next/navigation";
import { choosePersona } from "@/app/actions";
import { PERSONAS, type Persona } from "@/lib/access";
import { STORES } from "@/lib/stores";
import { updateDemo, useDemoData } from "./demo-data";

const PersonaContext = createContext<Persona>(PERSONAS[0]);

export function PersonaProvider({ persona, children }: { persona: Persona; children: React.ReactNode }) {
  return <PersonaContext.Provider value={persona}>{children}</PersonaContext.Provider>;
}

export function usePersona(): Persona {
  return useContext(PersonaContext);
}

/** The role switcher in the header: the demo's stand-in for logging in. */
export function PersonaSwitcher({ compact = false }: { compact?: boolean }) {
  const persona = usePersona();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      {!compact && <span className="hidden text-slate-500 sm:inline">Viewing as</span>}
      <select
        aria-label="Demo role"
        value={persona.id}
        disabled={pending}
        onChange={(e) => {
          const id = e.target.value;
          start(async () => {
            await choosePersona(id);
            router.refresh();
          });
        }}
        className="min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium disabled:opacity-60"
      >
        {PERSONAS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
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
