"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { can } from "@/lib/access";
import {
  actualCash,
  money,
  round2,
  signedMoney,
  variance,
  varianceState,
  VARIANCE_TOLERANCE,
  type CashLog,
} from "@/lib/cash";
import { downloadCsv } from "@/lib/csv";
import { addMonths, monthLabel, monthOf, nowHM, todayISO } from "@/lib/dates";
import { storeById } from "@/lib/stores";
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
  Readout,
  RoleTag,
  TableCard,
  tdCls,
  thCls,
} from "@/components/ui";

function parseMoney(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? round2(n) : null;
}

function varTone(v: number): "green" | "red" | undefined {
  const s = varianceState(v);
  return s === "balanced" ? "green" : s === "short" ? "red" : undefined;
}

function varText(v: number): string {
  const s = varianceState(v);
  return `${signedMoney(v)}${s === "balanced" ? " · balanced" : s === "short" ? " · short" : " · over"}`;
}

// ------------------------------------------------------------ today (staff)

export function CashToday() {
  const persona = usePersona();
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const today = todayISO();
  const record = data.cash.find((c) => c.storeId === storeId && c.date === today);
  const [editing, setEditing] = useState(false);
  const showForm = !record || editing;

  return (
    <Page width="lg">
      <PageHeader
        back={{ href: "/", label: "Menu" }}
        title={store.name}
        subtitle={`Cash check out · ${today}`}
        actions={
          <>
            <StorePicker />
            {can(persona, "cash.history") ? (
              <Link href="/cash/report" className={buttonCls("secondary")}>
                Report →
              </Link>
            ) : (
              <RoleTag>Report: owner</RoleTag>
            )}
          </>
        }
      />

      <div className="mb-4 text-sm">
        <span
          className={cx(
            "rounded-full px-3 py-1 font-medium",
            record ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800",
          )}
        >
          {record ? "✓ Check out recorded today" : "No cash check out recorded today yet"}
        </span>
      </div>

      {showForm ? (
        <CheckoutForm
          key={`${storeId}:${record?.savedAt ?? "new"}`}
          storeId={storeId}
          existing={record}
          onDone={() => setEditing(false)}
          onCancel={record ? () => setEditing(false) : undefined}
        />
      ) : (
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold text-slate-600">Today&apos;s check out</h2>
          <Breakdown log={record!} />
          <p className="mt-3 text-xs text-slate-500">
            By {record!.staffName} at {record!.savedAt.slice(11, 16)}. Staff see today only; one record per day.
          </p>
          <button type="button" className={cx(buttonCls("secondary"), "mt-4 w-full")} onClick={() => setEditing(true)}>
            Edit
          </button>
        </section>
      )}
    </Page>
  );
}

function CheckoutForm({
  storeId,
  existing,
  onDone,
  onCancel,
}: {
  storeId: string;
  existing: CashLog | undefined;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const data = useDemoData();
  const float = existing?.float ?? data.floats[storeId] ?? storeById(storeId).defaultFloat;
  const staffNames = useMemo(() => {
    const ids = new Set(data.roster.placements.filter((p) => p.storeId === storeId).map((p) => p.personId));
    return data.roster.people.filter((p) => ids.has(p.id)).map((p) => p.name).sort();
  }, [data.roster, storeId]);

  const [staff, setStaff] = useState(existing?.staffName ?? "");
  const [counted, setCounted] = useState(existing ? existing.counted.toFixed(2) : "");
  const [pos, setPos] = useState(existing ? existing.pos.toFixed(2) : "");
  const [receipts, setReceipts] = useState(existing?.receipts ? existing.receipts.toFixed(2) : "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const c = parseMoney(counted);
  const p = parseMoney(pos);
  const r = receipts.trim() === "" ? 0 : parseMoney(receipts);
  const v = c !== null && p !== null && r !== null ? variance({ counted: c, pos: p, receipts: r, float }) : null;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!staff) return setError("Choose who counted the till.");
    if (c === null) return setError("Enter the total cash amount in the drawer.");
    if (p === null) return setError("Enter the POS cash amount.");
    if (r === null) return setError("Receipts must be a dollar amount (or blank).");
    if (v !== null && varianceState(v) === "short" && note.trim() === "") {
      return setError(`The till is ${money(Math.abs(v))} short — add a note on what was checked.`);
    }
    const log: CashLog = {
      storeId,
      date: todayISO(),
      staffName: staff,
      counted: c,
      pos: p,
      receipts: r,
      float,
      note: note.trim(),
      savedAt: `${todayISO()}T${nowHM()}`,
    };
    updateDemo((d) => ({
      ...d,
      cash: [...d.cash.filter((x) => !(x.storeId === storeId && x.date === log.date)), log],
    }));
    onDone();
  }

  return (
    <form onSubmit={save} className="rounded-2xl bg-white p-5 shadow-sm" noValidate>
      <div className="grid gap-4">
        <Field label="Staff name">
          <select value={staff} onChange={(e) => setStaff(e.target.value)} className={inputCls}>
            <option value="">Choose a name…</option>
            {staffNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Total cash amount ($)">
          <input type="text" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="0.00" className={cx(inputCls, "tabular")} />
        </Field>
        <Readout label={`Actual cash amount (− ${money(float)} float)`}>{c !== null ? money(actualCash({ counted: c, float })) : "—"}</Readout>
        <Field label="Receipts paid from the till ($)" hint="Optional — e.g. shopping receipts paid in cash">
          <input type="text" inputMode="decimal" value={receipts} onChange={(e) => setReceipts(e.target.value)} placeholder="0.00" className={cx(inputCls, "tabular")} />
        </Field>
        <Field label="POS cash amount ($)">
          <input type="text" inputMode="decimal" value={pos} onChange={(e) => setPos(e.target.value)} placeholder="0.00" className={cx(inputCls, "tabular")} />
        </Field>
        <Readout label="Var" tone={v === null ? "muted" : varTone(v)}>
          {v === null ? "—" : varText(v)}
        </Readout>
        <Field label="Note" hint="Required if the till is short">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls} />
        </Field>
      </div>

      {error && (
        <div className="mt-4">
          <Notice tone="red">{error}</Notice>
        </div>
      )}
      <div className="mt-5 flex gap-3">
        <button type="submit" className={cx(buttonCls("primary", "lg"), "flex-1")}>
          {existing ? "Save changes" : "Submit"}
        </button>
        {onCancel ? (
          <button type="button" className={buttonCls("secondary", "lg")} onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button
            type="button"
            className={buttonCls("secondary", "lg")}
            onClick={() => {
              if (!staff && staffNames[0]) setStaff(staffNames[0]);
              setCounted(round2(float + 1032.4 - 24.5).toFixed(2));
              setPos("1032.40");
              setReceipts("24.50");
            }}
          >
            Sample
          </button>
        )}
      </div>
    </form>
  );
}

function Breakdown({ log }: { log: Pick<CashLog, "counted" | "pos" | "receipts" | "float"> }) {
  const v = variance(log);
  const rows: [string, string, string?][] = [
    ["Total cash", money(log.counted)],
    ["− Float", money(log.float)],
    ["Actual cash", money(actualCash(log)), "font-semibold"],
    ["+ Receipts", money(log.receipts)],
    ["POS", money(log.pos)],
  ];
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([k, val, cls]) => (
        <div key={k} className="flex justify-between py-1.5">
          <dt className="text-slate-600">{k}</dt>
          <dd className={cx("tabular", cls)}>{val}</dd>
        </div>
      ))}
      <div className="flex justify-between py-1.5">
        <dt className="font-semibold">Var</dt>
        <dd className={cx("font-semibold tabular", varTone(v) === "green" && "text-green-700", varTone(v) === "red" && "text-red-700")}>{varText(v)}</dd>
      </div>
    </dl>
  );
}

// ------------------------------------------------------------ report (owner)

export function CashReport() {
  const data = useDemoData();
  const { storeId } = useStoreScope();
  const store = storeById(storeId);
  const thisMonth = monthOf(todayISO());
  const [month, setMonth] = useState(thisMonth);
  const logs = data.cash
    .filter((c) => c.storeId === storeId && monthOf(c.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = logs.reduce(
    (t, l) => ({ actual: t.actual + actualCash(l), receipts: t.receipts + l.receipts, pos: t.pos + l.pos, variance: t.variance + variance(l) }),
    { actual: 0, receipts: 0, pos: 0, variance: 0 },
  );
  const earliest = data.cash.reduce((m, c) => (c.date < m ? c.date : m), todayISO());

  function exportCsv() {
    const rows: (string | number)[][] = [["Date", "Store", "Staff", "Total cash", "Float", "Actual cash", "Receipts", "POS", "Var", "Note"]];
    for (const l of [...logs].reverse()) {
      rows.push([l.date, store.name, l.staffName, l.counted, l.float, actualCash(l), l.receipts, l.pos, variance(l), l.note]);
    }
    downloadCsv(`cash-${store.id}-${month}.csv`, rows);
  }

  return (
    <Page width="4xl">
      <PageHeader
        back={{ href: "/cash", label: "Cash check out" }}
        title="Check cash report"
        subtitle={`${store.name} · variance within ±${money(VARIANCE_TOLERANCE)} counts as balanced`}
        actions={<StorePicker />}
      />

      <div className="mb-6 grid items-start gap-6 md:grid-cols-2">
        <FloatSettings key={storeId} storeId={storeId} />
        <Card title="Export" description="The month on screen, as a spreadsheet (the real system writes Excel).">
          <button type="button" onClick={exportCsv} disabled={logs.length === 0} className={buttonCls("export")}>
            Export {monthLabel(month)}
          </button>
        </Card>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-600">{monthLabel(month)}</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={buttonCls("secondary", "sm")}
            onClick={() => setMonth(addMonths(month, -1))}
            disabled={addMonths(month, -1) < monthOf(earliest)}
          >
            ← Previous
          </button>
          <button type="button" className={buttonCls("secondary", "sm")} onClick={() => setMonth(addMonths(month, 1))} disabled={month >= thisMonth}>
            Next →
          </button>
        </div>
      </div>
      {logs.length === 0 ? (
        <div className="rounded-2xl bg-white p-5 text-sm text-slate-500 shadow-sm">No check outs recorded this month.</div>
      ) : (
        <TableCard>
          <thead>
            <tr>
              <th className={thCls}>Date</th>
              <th className={thCls}>Total cash</th>
              <th className={thCls}>− Float</th>
              <th className={thCls}>Actual cash</th>
              <th className={thCls}>+ Receipts</th>
              <th className={thCls}>POS</th>
              <th className={thCls}>Var</th>
              <th className={thCls}>Staff</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => {
              const v = variance(l);
              return (
                <tr key={l.date}>
                  <td className={cx(tdCls, "whitespace-nowrap")}>
                    {l.date}
                    {l.note && (
                      <span className="block max-w-48 truncate text-xs text-slate-500" title={l.note}>
                        {l.note}
                      </span>
                    )}
                  </td>
                  <td className={cx(tdCls, "tabular")}>{money(l.counted)}</td>
                  <td className={cx(tdCls, "tabular text-slate-500")}>{money(l.float)}</td>
                  <td className={cx(tdCls, "tabular")}>{money(actualCash(l))}</td>
                  <td className={cx(tdCls, "tabular")}>{money(l.receipts)}</td>
                  <td className={cx(tdCls, "tabular")}>{money(l.pos)}</td>
                  <td className={cx(tdCls, "whitespace-nowrap font-medium tabular", varTone(v) === "green" && "text-green-700", varTone(v) === "red" && "text-red-700")}>
                    {signedMoney(v)}
                  </td>
                  <td className={tdCls}>{l.staffName}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-semibold">
              <td className="px-3 py-2">{logs.length} days</td>
              <td className="px-3 py-2" />
              <td className="px-3 py-2" />
              <td className="px-3 py-2 tabular">{money(round2(totals.actual))}</td>
              <td className="px-3 py-2 tabular">{money(round2(totals.receipts))}</td>
              <td className="px-3 py-2 tabular">{money(round2(totals.pos))}</td>
              <td className="px-3 py-2 tabular">{signedMoney(round2(totals.variance))}</td>
              <td className="px-3 py-2" />
            </tr>
          </tfoot>
        </TableCard>
      )}
      <p className="mt-3 text-xs text-slate-500">Every figure here is randomly generated for the demo.</p>
    </Page>
  );
}

function FloatSettings({ storeId }: { storeId: string }) {
  const data = useDemoData();
  const current = data.floats[storeId] ?? storeById(storeId).defaultFloat;
  const [value, setValue] = useState(current.toFixed(2));
  const [saved, setSaved] = useState(false);
  const parsed = parseMoney(value);
  return (
    <form
      className="rounded-2xl bg-white p-5 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed === null) return;
        updateDemo((d) => ({ ...d, floats: { ...d.floats, [storeId]: parsed } }));
        setSaved(true);
      }}
    >
      <h2 className="mb-1 font-semibold">Settings</h2>
      <Field label="Float amount ($)" hint="Copied onto each check out when it's saved, so changing it never rewrites past days.">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
          className={cx(inputCls, "tabular")}
        />
      </Field>
      <div className="mt-3 flex items-center gap-3">
        <button type="submit" className={buttonCls("primary")} disabled={parsed === null || parsed === current}>
          Save
        </button>
        {saved && <span className="text-sm text-green-700">✓ Saved</span>}
      </div>
    </form>
  );
}
