"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { can } from "@/lib/access";
import { downloadCsv } from "@/lib/csv";
import { addDays, nowHM, shortDate, todayISO } from "@/lib/dates";
import {
  checkByKey,
  checksFor,
  checkState,
  dayState,
  entryBreaches,
  isBreach,
  type CheckDef,
  type CheckKey,
  type HaccpEntry,
} from "@/lib/haccp";
import { storeById, type Store } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import {
  buttonCls,
  Card,
  cx,
  Field,
  inputCls,
  Notice,
  Page,
  PageHeader,
  Pill,
  RoleTag,
  selectCls,
  Table,
  TableCard,
  tdCls,
  thCls,
} from "@/components/ui";

function useStoreStaffNames(storeId: string): string[] {
  const data = useDemoData();
  return useMemo(() => {
    const ids = new Set(data.roster.placements.filter((p) => p.storeId === storeId).map((p) => p.personId));
    return data.roster.people.filter((p) => ids.has(p.id)).map((p) => p.name).sort();
  }, [data.roster, storeId]);
}

// ------------------------------------------------------------ today (staff)

export function HaccpToday() {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const today = todayISO();
  const checks = checksFor(store);
  const todays = data.haccp.filter((e) => e.storeId === storeId && e.date === today);
  const [selected, setSelected] = useState<CheckKey>("fridge");
  const active = checks.find((c) => c.key === selected) ?? checks[0];

  return (
    <Page width="lg">
      <PageHeader
        back={{ href: "/", label: "Menu" }}
        title={store.name}
        subtitle={`HACCP record · ${today}`}
        actions={
          <>
            <StorePicker />
            {can(persona, "haccp.history") ? (
              <Link href="/haccp/report" className={buttonCls("secondary")}>
                Reports →
              </Link>
            ) : (
              <RoleTag>Reports: managers</RoleTag>
            )}
          </>
        }
      />

      <nav className="mb-4 flex flex-wrap gap-1.5 text-sm" aria-label="Checks">
        {checks.map((c) => {
          const state = checkState(todays, c);
          const isActive = c.key === active.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setSelected(c.key)}
              aria-current={isActive ? "page" : undefined}
              className={cx(
                "rounded-full px-3 py-1.5 font-medium",
                isActive
                  ? "bg-slate-900 text-white"
                  : state === "full"
                    ? "bg-green-100 text-green-800 shadow-sm hover:bg-green-200"
                    : state === "partial"
                      ? "bg-amber-100 text-amber-800 shadow-sm hover:bg-amber-200"
                      : "bg-white text-slate-600 shadow-sm hover:bg-slate-50",
              )}
            >
              {state === "full" && "✓ "}
              {c.title}
            </button>
          );
        })}
      </nav>
      {!store.hasTrain && (
        <p className="-mt-2 mb-4 text-xs text-slate-500">{store.name} has no sushi train, so that check is switched off here.</p>
      )}

      <div className="space-y-4">
        <CheckForm key={`${storeId}:${active.key}`} check={active} store={store} todays={todays} />
        <TodaysRecords check={active} store={store} todays={todays} />
      </div>
    </Page>
  );
}

function CheckForm({ check, store, todays }: { check: CheckDef; store: Store; todays: HaccpEntry[] }) {
  const fields = check.fields(store);
  const staffNames = useStoreStaffNames(store.id);
  const has = (slot: string) => todays.some((e) => e.check === check.key && e.slot === slot);

  const firstMissing = check.slots.find((s) => !has(s.key));
  const [slot, setSlot] = useState(firstMissing?.key ?? check.slots[0].key);
  const existing = todays.find((e) => e.check === check.key && e.slot === slot);
  const [values, setValues] = useState<Record<string, string>>(() => toStrings(existing));
  const [action, setAction] = useState(existing?.correctiveAction ?? "");
  const [staff, setStaff] = useState(existing?.staffName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function pickSlot(next: string, keepSaved = false) {
    setSlot(next);
    const e = todays.find((x) => x.check === check.key && x.slot === next);
    setValues(toStrings(e));
    setAction(e?.correctiveAction ?? "");
    if (e) setStaff(e.staffName);
    setError(null);
    if (!keepSaved) setSaved(null);
  }

  const parsed = fields.map((f) => ({ f, raw: values[f.key] ?? "", n: Number(values[f.key]) }));
  const breaches = parsed.filter((p) => p.raw !== "" && Number.isFinite(p.n) && isBreach(p.f, p.n));

  function save(e: React.FormEvent) {
    e.preventDefault();
    for (const p of parsed) {
      if (p.raw === "" || !Number.isFinite(p.n)) return setError(`Enter a value for ${p.f.label}.`);
      if (p.n < p.f.min || p.n > p.f.max) return setError(`${p.f.label} must be between ${p.f.min} and ${p.f.max}.`);
    }
    if (!staff) return setError("Choose who recorded this.");
    if (breaches.length > 0 && action.trim().length < 5) {
      return setError("A reading is outside its limit — describe the corrective action before saving.");
    }
    const entry: HaccpEntry = {
      id: `h_${store.id}_${todayISO()}_${check.key}_${slot}`,
      storeId: store.id,
      date: todayISO(),
      check: check.key,
      slot,
      values: Object.fromEntries(parsed.map((p) => [p.f.key, p.n])),
      correctiveAction: breaches.length > 0 ? action.trim() : "",
      staffName: staff,
      time: nowHM(),
    };
    // One record per store/day/check/slot: saving again replaces it.
    updateDemo((d) => ({ ...d, haccp: [...d.haccp.filter((x) => x.id !== entry.id), entry] }));
    const label = check.slots.find((s) => s.key === slot)?.label ?? slot;
    setSaved(`✓ ${label} saved at ${entry.time}.`);
    const next = check.slots.find((s) => s.key !== slot && !has(s.key));
    if (next) pickSlot(next.key, true);
    else setError(null);
  }

  return (
    <form onSubmit={save} className="rounded-2xl bg-white p-5 shadow-sm" noValidate>
      <h2 className="text-sm font-semibold text-slate-600">{check.title}</h2>
      <p className="mt-1 text-xs text-slate-500">{check.description}</p>

      {check.slots.length > 1 && (
        <Field label="Check" className="mt-3">
          <select value={slot} onChange={(e) => pickSlot(e.target.value)} className={inputCls}>
            {check.slots.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
                {has(s.key) ? " ✓" : ""}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div className="mt-4 grid grid-cols-2 gap-4">
        {parsed.map(({ f, raw, n }) => {
          const bad = raw !== "" && Number.isFinite(n) && isBreach(f, n);
          return (
            <Field
              key={f.key}
              label={f.unit === "°C" ? `${f.label} °C` : f.label}
              hint={f.limit ? `Limit ${f.limit.text}` : undefined}
              error={bad ? `Outside the limit (${f.limit?.text})` : undefined}
            >
              <input
                type="number"
                inputMode="decimal"
                step={f.step}
                min={f.min}
                max={f.max}
                value={raw}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                className={cx(inputCls, bad && "border-red-400 bg-red-50")}
              />
            </Field>
          );
        })}
      </div>

      {breaches.length > 0 && (
        <Field label="Corrective action" hint="Required — what was done, and the re-check result" className="mt-4">
          <textarea
            value={action}
            onChange={(e) => setAction(e.target.value)}
            rows={3}
            className={cx(inputCls, "border-amber-400")}
            placeholder="e.g. Moved stock to Fridge 1, re-checked after 30 min at 3.9 °C"
          />
        </Field>
      )}

      <Field label="Recorded by" className="mt-4">
        <select value={staff} onChange={(e) => setStaff(e.target.value)} className={inputCls}>
          <option value="">Choose a name…</option>
          {staffNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </Field>

      {existing && !saved && (
        <p className="mt-3 text-xs text-slate-500">
          Already recorded at {existing.time} by {existing.staffName}. Saving again replaces it.
        </p>
      )}
      {error && (
        <div className="mt-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}
      {saved && !error && (
        <div className="mt-4">
          <Notice tone="green">{saved}</Notice>
        </div>
      )}

      <div className="mt-5 flex gap-3">
        <button type="submit" className={cx(buttonCls("primary", "lg"), "flex-1")}>
          {existing ? "Save changes" : "Save"}
        </button>
        <button
          type="button"
          className={buttonCls("secondary", "lg")}
          onClick={() => {
            const sample: Record<string, string> = {};
            for (const f of fields) sample[f.key] = String(sampleValue(f.key, check.key));
            setValues(sample);
            if (!staff && staffNames[0]) setStaff(staffNames[0]);
          }}
        >
          Sample
        </button>
      </div>
    </form>
  );
}

function sampleValue(fieldKey: string, check: CheckKey): number {
  if (fieldKey.startsWith("fridge")) return 3.2;
  if (fieldKey.startsWith("freezer")) return -19.5;
  if (fieldKey === "ph") return 4.2;
  if (fieldKey === "plates") return 6;
  if (check === "rice") return 31.5;
  if (check === "train") return 15.8;
  return 3.8;
}

function toStrings(entry: HaccpEntry | undefined): Record<string, string> {
  if (!entry) return {};
  return Object.fromEntries(Object.entries(entry.values).map(([k, v]) => [k, String(v)]));
}

function TodaysRecords({ check, store, todays }: { check: CheckDef; store: Store; todays: HaccpEntry[] }) {
  const fields = check.fields(store);
  const rows = check.slots
    .map((s) => ({ slot: s, entry: todays.find((e) => e.check === check.key && e.slot === s.key) }))
    .filter((r): r is { slot: (typeof r)["slot"]; entry: HaccpEntry } => Boolean(r.entry));
  if (rows.length === 0) return null;
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-2 text-sm font-semibold text-slate-600">Today&apos;s records</h2>
      <Table>
        <thead>
          <tr>
            {check.slots.length > 1 && <th className={thCls}>Check</th>}
            {fields.map((f) => (
              <th key={f.key} className={thCls}>
                {f.label}
              </th>
            ))}
            <th className={thCls}>By</th>
            <th className={thCls}>Time</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ slot, entry }) => (
            <tr key={slot.key}>
              {check.slots.length > 1 && <td className={tdCls}>{slot.label}</td>}
              {fields.map((f) => {
                const v = entry.values[f.key];
                const bad = v !== undefined && isBreach(f, v);
                return (
                  <td key={f.key} className={cx(tdCls, "tabular", bad && "font-semibold text-red-700")}>
                    {v ?? "—"}
                  </td>
                );
              })}
              <td className={tdCls}>{entry.staffName}</td>
              <td className={cx(tdCls, "tabular")}>{entry.time}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      {rows
        .filter((r) => r.entry.correctiveAction)
        .map((r) => (
          <p key={r.slot.key} className="mt-2 text-sm text-amber-800">
            <span className="font-medium">{r.slot.label}:</span> {r.entry.correctiveAction}
          </p>
        ))}
    </section>
  );
}

// ------------------------------------------------------------ report (managers)

export function HaccpReport() {
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const today = todayISO();
  const [days, setDays] = useState(14);
  const [open, setOpen] = useState<string | null>(null);
  const checks = checksFor(store);
  const dates = Array.from({ length: days }, (_, i) => addDays(today, -i));
  const byDate = new Map<string, HaccpEntry[]>();
  for (const e of data.haccp) {
    if (e.storeId !== storeId) continue;
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date)!.push(e);
  }
  const inRange = dates.flatMap((d) => byDate.get(d) ?? []);
  const breachCount = inRange.filter((e) => entryBreaches(store, e).length > 0).length;
  const fullDays = dates.filter((d) => d !== today && dayState(store, byDate.get(d) ?? []) === "full").length;

  function exportCsv() {
    const rows: (string | number)[][] = [
      ["Date", "Store", "Check", "Slot", "Reading", "Value", "Limit", "Breach", "Corrective action", "Recorded by", "Time"],
    ];
    for (const d of [...dates].reverse()) {
      for (const e of (byDate.get(d) ?? []).sort((a, b) => a.time.localeCompare(b.time))) {
        const c = checkByKey(e.check);
        const slotLabel = c.slots.find((s) => s.key === e.slot)?.label ?? e.slot;
        for (const f of c.fields(store)) {
          const v = e.values[f.key];
          if (v === undefined) continue;
          rows.push([d, store.name, c.title, slotLabel, f.label, v, f.limit?.text ?? "", isBreach(f, v) ? "YES" : "", e.correctiveAction, e.staffName, e.time]);
        }
      }
    }
    downloadCsv(`haccp-${store.id}-${dates[dates.length - 1]}-to-${today}.csv`, rows);
  }

  return (
    <Page width="4xl">
      <PageHeader
        back={{ href: "/haccp", label: "HACCP records" }}
        title="HACCP report"
        subtitle={`${store.name} · last ${days} days · click a day for the readings`}
        actions={<StorePicker />}
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Days fully complete" value={`${fullDays} / ${days - 1}`} hint="not counting today" />
        <Stat label="Readings out of limit" value={String(breachCount)} hint="each has a corrective action" tone={breachCount ? "amber" : undefined} />
        <Card>
          <p className="text-sm font-medium">Export</p>
          <div className="mt-2 flex items-center gap-2">
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={selectCls} aria-label="Period">
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
            <button type="button" onClick={exportCsv} className={buttonCls("export")}>
              Export CSV
            </button>
          </div>
        </Card>
      </div>

      <TableCard>
        <thead>
          <tr>
            <th className={thCls}>Date</th>
            {checks.map((c) => (
              <th key={c.key} className={thCls}>
                {c.title}
              </th>
            ))}
            <th className={thCls}>Issues</th>
          </tr>
        </thead>
        <tbody>
          {dates.map((d) => {
            const list = byDate.get(d) ?? [];
            const issues = list.filter((e) => entryBreaches(store, e).length > 0);
            const expanded = open === d;
            return (
              <ReportRow
                key={d}
                date={d}
                today={today}
                store={store}
                list={list}
                issues={issues.length}
                expanded={expanded}
                onToggle={() => setOpen(expanded ? null : d)}
                checks={checks}
              />
            );
          })}
        </tbody>
      </TableCard>
    </Page>
  );
}

function ReportRow({
  date,
  today,
  store,
  list,
  issues,
  expanded,
  onToggle,
  checks,
}: {
  date: string;
  today: string;
  store: Store;
  list: HaccpEntry[];
  issues: number;
  expanded: boolean;
  onToggle: () => void;
  checks: CheckDef[];
}) {
  return (
    <>
      <tr
        onClick={list.length ? onToggle : undefined}
        className={cx(list.length > 0 && "cursor-pointer hover:bg-slate-50", expanded && "bg-slate-50")}
      >
        <td className={cx(tdCls, "whitespace-nowrap")}>
          {shortDate(date)} {date === today && <Pill tone="blue">Today</Pill>}
        </td>
        {checks.map((c) => {
          const state = checkState(list, c);
          const missed = state !== "full" && date !== today;
          const done = c.slots.filter((s) => list.some((e) => e.check === c.key && e.slot === s.key)).length;
          return (
            <td key={c.key} className={tdCls}>
              {state === "full" ? (
                <span className="font-medium text-green-700">✓</span>
              ) : state === "partial" ? (
                <span className={missed ? "font-medium text-red-700" : "text-amber-700"}>
                  {done}/{c.slots.length}
                </span>
              ) : (
                <span className={missed ? "font-medium text-red-700" : "text-slate-400"}>{missed ? "Missed" : "—"}</span>
              )}
            </td>
          );
        })}
        <td className={tdCls}>{issues > 0 ? <Pill tone="amber">⚠ {issues}</Pill> : <span className="text-slate-400">—</span>}</td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={checks.length + 2} className="border-b border-slate-200 bg-slate-50 px-3 py-3">
            <div className="grid gap-3 md:grid-cols-2">
              {checks.map((c) => {
                const rows = list.filter((e) => e.check === c.key);
                if (rows.length === 0) return null;
                const fields = c.fields(store);
                return (
                  <div key={c.key} className="rounded-xl bg-white p-3 text-sm shadow-sm">
                    <p className="font-semibold">{c.title}</p>
                    <ul className="mt-1 space-y-1">
                      {c.slots.map((s) => {
                        const e = rows.find((r) => r.slot === s.key);
                        if (!e) return null;
                        return (
                          <li key={s.key} className="text-slate-600">
                            {c.slots.length > 1 && <span className="text-slate-500">{s.label}: </span>}
                            {fields.map((f, i) => {
                              const v = e.values[f.key];
                              const bad = v !== undefined && isBreach(f, v);
                              return (
                                <span key={f.key} className={cx("tabular", bad && "font-semibold text-red-700")}>
                                  {i > 0 && ", "}
                                  {f.label} {v}
                                </span>
                              );
                            })}{" "}
                            <span className="text-slate-400">
                              · {e.staffName} {e.time}
                            </span>
                            {e.correctiveAction && <span className="mt-0.5 block text-amber-800">↳ {e.correctiveAction}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "amber" }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-medium">{label}</p>
      <p className={cx("mt-1 text-2xl font-semibold tabular", tone === "amber" && "text-amber-700")}>{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
