"use client";

import { useState } from "react";
import { can, type Permission } from "@/lib/access";
import { addDays, mondayOf, shortDate, todayISO, weekDates, weekRangeText, WEEKDAYS } from "@/lib/dates";
import { newId } from "@/lib/random";
import {
  BREAK_OPTIONS,
  breakText,
  contractState,
  EMPLOYMENT_LABEL,
  hoursText,
  isEditableWeek,
  KITCHEN_STATIONS,
  parseTimeInput,
  sectionLabel,
  shiftError,
  shiftMinutes,
  suggestedBreak,
  type Employment,
  type Person,
  type Section,
  type Shift,
  type Station,
} from "@/lib/roster";
import { storeName } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { Modal } from "@/components/modal";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { buttonCls, cx, Field, inputCls, Notice, Page, PageHeader, Pill, RoleTag } from "@/components/ui";

export const EDIT_PERMISSION: Record<Section, Permission> = {
  kitchen: "roster.edit.kitchen",
  foh: "roster.edit.foh",
};

type Draft = { start: string; finish: string; breakMin: number; station: Station | "" };
const cellKey = (personId: string, date: string) => `${personId}|${date}`;

function weekRelation(monday: string, today: string): string {
  const diff = Math.round((Date.parse(monday) - Date.parse(mondayOf(today))) / (7 * 86_400_000));
  if (diff === 0) return "This week";
  if (diff === 1) return "Next week";
  if (diff === -1) return "Last week";
  return diff > 0 ? `In ${diff} weeks` : `${-diff} weeks ago`;
}

export function RosterGrid({ section }: { section: Section }) {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const today = todayISO();
  const [monday, setMonday] = useState(mondayOf(today));
  const [drafts, setDrafts] = useState<Record<string, Draft> | null>(null);
  const [errorAt, setErrorAt] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const [adding, setAdding] = useState(false);

  const editMode = drafts !== null;
  const mayEdit = can(persona, EDIT_PERMISSION[section]);
  const editable = mayEdit && isEditableWeek(monday, today);
  const showLegal = can(persona, "roster.legalNames");
  const dates = weekDates(monday);
  const cellEditable = (date: string) => date >= today;

  const people = data.roster.placements
    .filter((p) => p.storeId === storeId && p.section === section)
    .map((p) => data.roster.people.find((x) => x.id === p.personId))
    .filter((p): p is Person => Boolean(p))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shifts = data.roster.shifts.filter(
    (s) => s.storeId === storeId && s.section === section && s.date >= dates[0] && s.date <= dates[6],
  );
  const shiftAt = (personId: string, date: string) => shifts.find((s) => s.personId === personId && s.date === date);
  const elsewhereAt = (personId: string, date: string) =>
    data.roster.shifts.find((x) => x.personId === personId && x.date === date && (x.storeId !== storeId || x.section !== section));
  const personMinutes = (personId: string) => shifts.filter((s) => s.personId === personId).reduce((t, s) => t + shiftMinutes(s), 0);
  const dayMinutes = (date: string) => shifts.filter((s) => s.date === date).reduce((t, s) => t + shiftMinutes(s), 0);
  const weekMinutes = shifts.reduce((t, s) => t + shiftMinutes(s), 0);

  function goWeek(next: string) {
    setMonday(next);
    setDrafts(null);
    setErrorAt(null);
    setMessage(null);
  }

  function startEdit() {
    const d: Record<string, Draft> = {};
    for (const p of people) {
      for (const date of dates) {
        if (!cellEditable(date)) continue;
        const s = shiftAt(p.id, date);
        d[cellKey(p.id, date)] = s
          ? { start: s.start, finish: s.finish, breakMin: s.breakMin, station: s.station ?? "" }
          : { start: "", finish: "", breakMin: 30, station: "" };
      }
    }
    setDrafts(d);
    setMessage(null);
    setErrorAt(null);
  }

  function setDraft(key: string, patch: Partial<Draft>) {
    setDrafts((all) => (all ? { ...all, [key]: { ...all[key], ...patch } } : all));
    if (errorAt === key) setErrorAt(null);
  }

  function save() {
    if (!drafts) return;
    const upserts: Shift[] = [];
    const removals = new Set<string>();
    for (const [key, d] of Object.entries(drafts)) {
      const [personId, date] = key.split("|");
      const person = people.find((p) => p.id === personId)!;
      const existing = shiftAt(personId, date);
      const where = `${person.name}, ${shortDate(date)}`;
      if (d.start.trim() === "" && d.finish.trim() === "") {
        if (existing) removals.add(existing.id);
        continue;
      }
      const start = parseTimeInput(d.start);
      const finish = parseTimeInput(d.finish);
      if (!start || !finish) {
        setErrorAt(key);
        return setMessage({ tone: "red", text: `${where}: fill in both Start and Finish as times like 9:30 or 1730. Nothing was saved.` });
      }
      const breakMin = suggestedBreak(start, finish) ? d.breakMin : 0;
      const err = shiftError(start, finish, breakMin);
      if (err) {
        setErrorAt(key);
        return setMessage({ tone: "red", text: `${where}: ${err} Nothing was saved.` });
      }
      const clash = elsewhereAt(personId, date);
      if (clash) {
        setErrorAt(key);
        return setMessage({ tone: "red", text: `${where}: already rostered at ${storeName(clash.storeId)} that day. Nothing was saved.` });
      }
      upserts.push({
        id: existing?.id ?? newId("shift"),
        personId,
        storeId,
        section,
        date,
        start,
        finish,
        breakMin,
        station: section === "kitchen" && d.station ? d.station : null,
      });
    }
    const replaced = new Set([...upserts.map((s) => s.id), ...removals]);
    updateDemo((d) => ({
      ...d,
      roster: { ...d.roster, shifts: [...d.roster.shifts.filter((s) => !replaced.has(s.id)), ...upserts] },
    }));
    setDrafts(null);
    setErrorAt(null);
    setMessage({ tone: "green", text: "✓ Roster saved." });
  }

  function copyLastWeek() {
    const prevDates = weekDates(addDays(monday, -7));
    const onRoster = new Set(people.map((p) => p.id));
    let added = 0;
    updateDemo((d) => {
      const existing = d.roster.shifts;
      const copies: Shift[] = [];
      for (const s of existing) {
        if (s.storeId !== storeId || s.section !== section) continue;
        if (!prevDates.includes(s.date) || !onRoster.has(s.personId)) continue;
        const date = addDays(s.date, 7);
        if (date < today) continue;
        // Never double-book someone who works at another store that day.
        if (existing.some((x) => x.personId === s.personId && x.date === date)) continue;
        copies.push({ ...s, id: newId("shift"), date });
      }
      added = copies.length;
      return { ...d, roster: { ...d.roster, shifts: [...existing, ...copies] } };
    });
    setMessage(
      added
        ? { tone: "green", text: `✓ Copied ${added} shift${added === 1 ? "" : "s"} from last week.` }
        : { tone: "red", text: "Last week had no shifts to copy." },
    );
  }

  return (
    <Page width="6xl">
      <PageHeader
        back={{ href: "/roster", label: "Roster" }}
        title={sectionLabel(section)}
        subtitle={storeName(storeId)}
        actions={
          <>
            <StorePicker />
            {!mayEdit && <RoleTag>Read-only for {persona.short}</RoleTag>}
          </>
        }
      />

      <section className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <button type="button" onClick={() => goWeek(addDays(monday, -7))} className={cx(buttonCls("secondary"), "justify-self-start")}>
          ←<span className="hidden @md:inline"> Previous</span>
        </button>
        <div className="text-center">
          <p className="text-sm text-slate-500">{weekRelation(monday, today)}</p>
          <p className="font-semibold">{weekRangeText(monday)}</p>
        </div>
        <button type="button" onClick={() => goWeek(addDays(monday, 7))} className={cx(buttonCls("secondary"), "justify-self-end")}>
          <span className="hidden @md:inline">Next </span>→
        </button>
        {editable && (
          <div className="col-span-3 flex flex-wrap items-center justify-end gap-2">
            {editMode ? (
              <>
                <span className="mr-auto text-sm text-slate-500">Type times like 9:30 or 1730. Clear both boxes to remove a shift.</span>
                <button type="button" className={buttonCls("secondary")} onClick={() => goWeek(monday)}>
                  Cancel
                </button>
                <button type="button" className={buttonCls("primary")} onClick={save}>
                  Save
                </button>
              </>
            ) : (
              <>
                <button type="button" className={cx(buttonCls("secondary"), "mr-auto text-slate-500")} onClick={() => setAdding(true)}>
                  + Add a name
                </button>
                {shifts.length === 0 && (
                  <button type="button" className={buttonCls("secondary")} onClick={copyLastWeek}>
                    Copy last week
                  </button>
                )}
                <button type="button" className={buttonCls("primary")} onClick={startEdit} disabled={people.length === 0}>
                  Edit
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {message && (
        <div className="mb-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="max-h-[75vh] overflow-auto">
          <table className="w-full min-w-[58rem] table-fixed border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-30 w-36 border border-slate-300 bg-slate-100 px-1.5 py-1.5 text-left align-bottom shadow-[2px_0_0_0_var(--color-slate-400)]">
                  Name
                </th>
                {dates.map((d, i) => (
                  <th
                    key={d}
                    className={cx(
                      "sticky top-0 z-20 border border-slate-300 p-2 text-center align-bottom",
                      d === today ? "bg-sky-100" : "bg-slate-100",
                    )}
                  >
                    <span className="block">{WEEKDAYS[i]}</span>
                    <span className="block text-xs font-normal text-slate-500">{shortDate(d).split(" ").slice(1).join(" ")}</span>
                    <span className="mt-1 flex justify-between px-1 text-xs font-normal text-slate-500">
                      <span>Start</span>
                      <span>Finish</span>
                    </span>
                  </th>
                ))}
                <th className="sticky top-0 z-20 w-24 border border-slate-300 bg-slate-100 p-2 text-center align-bottom">Total Hours</th>
              </tr>
            </thead>
            <tbody>
              {people.length === 0 && (
                <tr>
                  <td colSpan={9} className="border border-slate-300 p-6 text-center text-slate-400">
                    Nobody on this roster yet.
                  </td>
                </tr>
              )}
              {people.map((person) => {
                const minutes = personMinutes(person.id);
                const cs = contractState(person, minutes);
                return (
                  <tr key={person.id} className="bg-white">
                    <th className="sticky left-0 z-10 border border-slate-300 bg-inherit px-1.5 py-1.5 text-left align-middle font-normal leading-tight shadow-[2px_0_0_0_var(--color-slate-400)]">
                      <span className="block font-semibold">{person.name}</span>
                      {showLegal && (
                        <span className="block text-xs text-violet-700" title="Legal name — owner only">
                          {person.legalName}
                        </span>
                      )}
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {EMPLOYMENT_LABEL[person.employment]}
                        {person.contractHours !== null && ` · ${person.contractHours} h`}
                      </span>
                    </th>
                    {dates.map((date) => {
                      const key = cellKey(person.id, date);
                      const draft = drafts?.[key];
                      if (editMode && draft) {
                        return (
                          <EditCell
                            key={date}
                            draft={draft}
                            section={section}
                            error={errorAt === key}
                            onChange={(patch) => setDraft(key, patch)}
                            label={`${person.name} ${shortDate(date)}`}
                          />
                        );
                      }
                      const s = shiftAt(person.id, date);
                      const other = s ? undefined : elsewhereAt(person.id, date);
                      return (
                        <td
                          key={date}
                          className={cx(
                            "border border-slate-300 p-0 text-center align-top",
                            editMode && "bg-slate-100 text-slate-400",
                            !editMode && date === today && "bg-sky-50/60",
                          )}
                        >
                          <div className="min-h-[3.5rem] p-2">
                            {s ? (
                              <>
                                <div className="flex justify-between gap-2 whitespace-nowrap tabular">
                                  <span>{s.start}</span>
                                  <span>{s.finish}</span>
                                </div>
                                {s.breakMin > 0 && <div className="text-slate-500">{breakText(s.breakMin)}</div>}
                                <div>{hoursText(shiftMinutes(s))}</div>
                                {s.station && <div className="font-medium text-slate-700">{s.station}</div>}
                              </>
                            ) : other ? (
                              <div className="text-xs leading-tight text-slate-400">
                                At {storeName(other.storeId)}
                                {other.section !== section ? (other.section === "foh" ? " (FOH)" : " (kitchen)") : ""}
                              </div>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                    <td className="border border-slate-300 p-2 text-center align-middle">
                      <span className="block font-semibold tabular">{hoursText(minutes)}</span>
                      {cs === "under" && <Pill tone="amber">under {person.contractHours} h</Pill>}
                      {cs === "over" && <Pill tone="red">over {person.contractHours} h</Pill>}
                      {cs === "met" && <Pill tone="green">contract met</Pill>}
                    </td>
                  </tr>
                );
              })}
              {people.length > 0 && (
                <tr className="bg-slate-50 font-semibold">
                  <th className="sticky left-0 z-10 border border-slate-300 bg-inherit px-1.5 py-1.5 text-left leading-tight shadow-[2px_0_0_0_var(--color-slate-400)]">
                    Total
                    <span className="block text-xs font-normal text-slate-500">{people.length} on the roster</span>
                  </th>
                  {dates.map((d) => {
                    const m = dayMinutes(d);
                    return (
                      <td key={d} className={cx("border border-slate-300 p-2 text-center tabular", m === 0 && "font-normal text-slate-400")}>
                        {hoursText(m)}
                      </td>
                    );
                  })}
                  <td className="border border-slate-300 p-2 text-center tabular">{hoursText(weekMinutes)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-3 text-xs text-slate-500">
        Hours = finish − start − unpaid break. A person is one record across the business, so “At Hillcrest” means they&apos;re rostered at
        another store that day and can&apos;t be double-booked here.
        {mayEdit && " Past days and past weeks are read-only."}
      </p>

      {adding && <AddPerson storeId={storeId} section={section} onClose={() => setAdding(false)} />}
    </Page>
  );
}

function EditCell({
  draft,
  section,
  error,
  onChange,
  label,
}: {
  draft: Draft;
  section: Section;
  error: boolean;
  onChange: (patch: Partial<Draft>) => void;
  label: string;
}) {
  const start = parseTimeInput(draft.start);
  const finish = parseTimeInput(draft.finish);
  const showBreak = start && finish && suggestedBreak(start, finish) > 0;
  const box = "min-w-0 flex-1 rounded border border-slate-300 bg-white px-0.5 py-1 text-center text-sm";
  return (
    <td className={cx("border p-0.5 align-top", error ? "border-red-500 bg-red-50" : "border-slate-300 bg-sky-50")}>
      <div className="flex gap-0.5">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label} start`}
          placeholder="Start"
          value={draft.start}
          onChange={(e) => onChange({ start: e.target.value })}
          className={box}
        />
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label} finish`}
          placeholder="Finish"
          value={draft.finish}
          onChange={(e) => onChange({ finish: e.target.value })}
          className={box}
        />
      </div>
      {showBreak && (
        <select
          aria-label={`${label} break`}
          value={draft.breakMin}
          onChange={(e) => onChange({ breakMin: Number(e.target.value) })}
          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-0.5 py-1 text-xs"
        >
          {BREAK_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {breakText(m)}
            </option>
          ))}
        </select>
      )}
      {section === "kitchen" && (draft.start || draft.finish) && (
        <select
          aria-label={`${label} station`}
          value={draft.station}
          onChange={(e) => onChange({ station: e.target.value as Station | "" })}
          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-0.5 py-1 text-xs"
        >
          <option value="">Position…</option>
          {KITCHEN_STATIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
    </td>
  );
}

function AddPerson({ storeId, section, onClose }: { storeId: string; section: Section; onClose: () => void }) {
  const data = useDemoData();
  const persona = usePersona();
  const showLegal = can(persona, "roster.legalNames");
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const onThis = new Set(data.roster.placements.filter((p) => p.storeId === storeId && p.section === section).map((p) => p.personId));
  const candidates = data.roster.people.filter((p) => !onThis.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const [personId, setPersonId] = useState(candidates[0]?.id ?? "");
  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [employment, setEmployment] = useState<Employment>("casual");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (mode === "existing") {
      if (!personId) return setError("Choose a person.");
      updateDemo((d) => ({ ...d, roster: { ...d.roster, placements: [...d.roster.placements, { personId, storeId, section }] } }));
      return onClose();
    }
    if (name.trim() === "") return setError("Enter the name the store uses.");
    const id = newId("person");
    const person: Person = {
      id,
      name: name.trim(),
      legalName: legalName.trim() || name.trim(),
      employment,
      contractHours: employment === "casual" ? null : employment === "full-time" ? 38 : 20,
    };
    updateDemo((d) => ({
      ...d,
      roster: {
        ...d.roster,
        people: [...d.roster.people, person],
        placements: [...d.roster.placements, { personId: id, storeId, section }],
      },
    }));
    onClose();
  }

  return (
    <Modal title={`Add a name · ${sectionLabel(section)}`} onClose={onClose}>
      <div className="mb-4 flex gap-1.5 text-sm">
        {(["existing", "new"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cx(
              "rounded-full px-3 py-1.5 font-medium",
              mode === m ? "bg-slate-900 text-white" : "bg-white text-slate-600 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50",
            )}
          >
            {m === "existing" ? "Already on staff" : "New person"}
          </button>
        ))}
      </div>
      {mode === "existing" ? (
        <Field label="Person" hint="Same person, same record — their hours add up across stores.">
          <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={inputCls}>
            {candidates.map((p) => {
              const where = data.roster.placements
                .filter((x) => x.personId === p.id)
                .map((x) => `${storeName(x.storeId)} ${x.section === "foh" ? "FOH" : "kitchen"}`)
                .join(", ");
              return (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {showLegal ? ` (${p.legalName})` : ""} — {where || "no roster"}
                </option>
              );
            })}
          </select>
        </Field>
      ) : (
        <div className="space-y-3">
          <Field label="Name on the roster">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="e.g. Jess" />
          </Field>
          {showLegal && (
            <Field label="Legal name" hint="Owner only. New hires usually arrive through the new staff form instead.">
              <input value={legalName} onChange={(e) => setLegalName(e.target.value)} className={inputCls} />
            </Field>
          )}
          <Field label="Employment">
            <select value={employment} onChange={(e) => setEmployment(e.target.value as Employment)} className={inputCls}>
              {(Object.keys(EMPLOYMENT_LABEL) as Employment[]).map((k) => (
                <option key={k} value={k}>
                  {EMPLOYMENT_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <Notice tone="red">{error}</Notice>
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={buttonCls("secondary")} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={buttonCls("primary")} onClick={save}>
          Add
        </button>
      </div>
    </Modal>
  );
}
