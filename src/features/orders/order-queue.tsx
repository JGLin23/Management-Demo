"use client";

// Head office's side of supplier ordering, laid out like the production
// "Kitchen orders" pages: a queue of every store submission, grouped by day,
// and a per-store review page where each supplier's lines are ordered.

import { useState } from "react";
import { monthOf, nowHM, todayISO } from "@/lib/dates";
import {
  isArchived,
  lineTotal,
  nextDelivery,
  notePending,
  orderEmailBody,
  orderEmailSubject,
  PRODUCTS,
  productById,
  qtyText,
  requestState,
  supplierById,
  SUPPLIERS,
  type OrderBatch,
  type OrderLine,
  type OrderRequest,
  type OrdersData,
} from "@/lib/orders";
import { newId } from "@/lib/random";
import { STORES, storeName } from "@/lib/stores";
import { updateDemo, useDemoData, type DemoData } from "@/components/demo-data";
import { Modal } from "@/components/modal";
import { buttonCls, cx, Notice, Page, PageHeader } from "@/components/ui";

const chip = "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium";
const tabCls = (active: boolean) =>
  cx("rounded-lg px-3 py-2 text-sm font-medium", active ? "bg-slate-900 text-white" : "border border-slate-300 bg-white hover:bg-slate-50");

function linesOf(orders: OrdersData, requestId: string): OrderLine[] {
  return orders.lines.filter((l) => l.requestId === requestId);
}

/** Drop a request once it has neither lines nor a note left. */
function withoutEmptyRequests(orders: OrdersData): OrdersData {
  return {
    ...orders,
    requests: orders.requests.filter((r) => r.note.trim() !== "" || orders.lines.some((l) => l.requestId === r.id)),
  };
}

// ------------------------------------------------------------ head office panel

/** The queue, and one store's review page opened from it, in one panel. */
export function OrdersAdmin() {
  const [reviewing, setReviewing] = useState<string | null>(null);
  return reviewing ? (
    <OrderReview storeId={reviewing} onBack={() => setReviewing(null)} onSwitchStore={setReviewing} />
  ) : (
    <OrdersQueue onReview={setReviewing} />
  );
}

const linkBtn = "text-slate-600 underline";

// ------------------------------------------------------------ the queue

function OrdersQueue({ onReview }: { onReview: (storeId: string) => void }) {
  const data = useDemoData();
  const [tab, setTab] = useState<"waiting" | "all">("waiting");
  const [month, setMonth] = useState(monthOf(todayISO()));
  const [flash, setFlash] = useState<string | null>(null);

  const withState = data.orders.requests.map((r) => {
    const lines = linesOf(data.orders, r.id);
    return { r, lines, state: requestState(r, lines) };
  });
  const pendingCount = withState.filter((x) => x.state !== "full").length;
  const shown = withState
    .filter((x) => (tab === "waiting" ? x.state !== "full" : monthOf(x.r.submittedAt) === month))
    .sort((a, b) => b.r.submittedAt.localeCompare(a.r.submittedAt));
  const days: [string, typeof shown][] = [];
  for (const x of shown) {
    const day = x.r.submittedAt.slice(0, 10);
    const last = days[days.length - 1];
    if (last && last[0] === day) last[1].push(x);
    else days.push([day, [x]]);
  }

  function remove(r: OrderRequest) {
    if (!window.confirm(`Delete this order from ${storeName(r.storeId)}? It hasn't gone to any supplier yet.`)) return;
    updateDemo((d) => ({
      ...d,
      orders: {
        ...d.orders,
        requests: d.orders.requests.filter((x) => x.id !== r.id),
        lines: d.orders.lines.filter((l) => l.requestId !== r.id),
      },
    }));
    setFlash("✓ Order deleted.");
  }

  return (
    <Page width="2xl">
      <PageHeader
        title="Supplier orders"
        subtitle={
          pendingCount === 0
            ? "Nothing waiting — every order has gone to its suppliers."
            : `${pendingCount} order${pendingCount === 1 ? "" : "s"} waiting to be ordered`
        }
      />

      {flash && (
        <div className="mb-4">
          <Notice tone="green">{flash}</Notice>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" className={tabCls(tab === "waiting")} onClick={() => setTab("waiting")}>
          Waiting ({pendingCount})
        </button>
        <button type="button" className={tabCls(tab === "all")} onClick={() => setTab("all")}>
          All
        </button>
        {tab === "all" && (
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            aria-label="Month"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        )}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl bg-white p-5 text-sm text-slate-500 shadow-sm">
          {tab === "all" ? `No orders sent in ${month}.` : "No orders waiting."}
        </div>
      ) : (
        <div className="grid gap-3">
          {days.map(([day, list]) => (
            <section key={day}>
              <h2 className="mb-2 mt-3 text-sm font-semibold text-slate-600">{day}</h2>
              <div className="grid gap-3">
                {list.map(({ r, lines, state }) => {
                  const noteOnly = lines.length === 0;
                  const archived = isArchived(lines);
                  return (
                    <div
                      key={r.id}
                      className={cx("rounded-2xl p-4 shadow-sm", state === "full" ? "bg-green-50" : state === "partial" ? "bg-amber-50" : "bg-white")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-600">
                          <span className="text-slate-900">{storeName(r.storeId)}</span> · Sent {r.submittedAt.slice(11, 16)} ·{" "}
                          {noteOnly ? "Note only" : `${lines.length} item${lines.length === 1 ? "" : "s"}`}
                        </span>
                        {state === "full" ? (
                          <span className={cx(chip, "bg-green-100 text-green-800")}>✓ Ordered</span>
                        ) : state === "partial" ? (
                          <span className={cx(chip, "bg-amber-100 text-amber-800")}>Partially ordered</span>
                        ) : (
                          <span className={cx(chip, "bg-amber-100 text-amber-800")}>Waiting</span>
                        )}
                      </div>

                      {r.note && (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                          {r.note}
                          {!notePending(r) && <span className={cx(chip, "ml-2 whitespace-nowrap bg-green-100 text-green-800")}>✓ Ordered</span>}
                        </p>
                      )}

                      {state === "full" && !noteOnly ? (
                        <div className="mt-2 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="text-slate-400">
                                <th className="pb-1 pr-2 font-medium">Product</th>
                                <th className="pb-1 pr-2 font-medium">Supplier</th>
                                <th className="pb-1 text-right font-medium">Qty</th>
                              </tr>
                            </thead>
                            <tbody>
                              {lines.map((l) => {
                                const p = productById(l.productId);
                                return (
                                  <tr key={l.id} className="border-t border-slate-100">
                                    <td className="py-1 pr-2">{p?.name}</td>
                                    <td className="py-1 pr-2 text-slate-500">{p ? supplierById(p.supplierId).name : ""}</td>
                                    <td className="py-1 text-right">{qtyText(l)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : state !== "full" ? (
                        <p className="mt-2 text-sm">
                          <button type="button" onClick={() => onReview(r.storeId)} className={linkBtn}>
                            Review &amp; order →
                          </button>
                        </p>
                      ) : null}

                      {!archived && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => remove(r)} className={buttonCls("danger", "sm")}>
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}

// ------------------------------------------------------------ one store's review

type Flash = { text: string; batch?: OrderBatch };

function OrderReview({
  storeId,
  onBack,
  onSwitchStore,
}: {
  storeId: string;
  onBack: () => void;
  onSwitchStore: (storeId: string) => void;
}) {
  const data = useDemoData();
  const today = todayISO();
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [preview, setPreview] = useState<OrderBatch | null>(null);

  const pending = data.orders.lines.filter((l) => l.storeId === storeId && l.sentAt === null);
  const requestById = new Map(data.orders.requests.map((r) => [r.id, r]));
  const notes = data.orders.requests
    .filter((r) => r.storeId === storeId && r.note.trim() !== "")
    .filter((r) => notePending(r) || r.noteOrderedAt?.slice(0, 10) === today)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const pendingNotes = notes.filter(notePending).length;
  const groups = SUPPLIERS.map((s) => ({
    supplier: s,
    lines: pending
      .filter((l) => productById(l.productId)?.supplierId === s.id)
      .sort((a, b) => (requestById.get(a.requestId)?.submittedAt ?? "").localeCompare(requestById.get(b.requestId)?.submittedAt ?? "")),
  })).filter((g) => g.lines.length > 0);

  const otherWaiting = STORES.filter((s) => s.id !== storeId)
    .map((s) => ({ store: s, count: data.orders.lines.filter((l) => l.storeId === s.id && l.sentAt === null).length }))
    .filter((x) => x.count > 0);

  const waitingParts = [
    pending.length > 0 ? `${pending.length} item${pending.length === 1 ? "" : "s"} waiting, grouped by supplier` : null,
    pendingNotes > 0 ? `${pendingNotes} note${pendingNotes === 1 ? "" : "s"} to action` : null,
  ].filter(Boolean);

  function order(supplierId: string, lines: OrderLine[], byEmail: boolean) {
    const supplier = supplierById(supplierId);
    if (!byEmail && supplier.orderByEmail) {
      if (!window.confirm(`No email will be sent to ${supplier.name}. Mark this order as ordered anyway?`)) return;
    }
    const deliveryDate = nextDelivery(supplier, today);
    const sentAt = `${today}T${nowHM()}`;
    const batchId = newId("batch");
    const frozen = lines.map((l) => ({ ...l, sentAt, batchId, sentTotal: lineTotal(l) }));
    const batch: OrderBatch = {
      id: batchId,
      storeId,
      supplierId,
      sentAt,
      deliveryDate,
      byEmail,
      subject: orderEmailSubject(storeId, deliveryDate),
      body: orderEmailBody(supplier, storeId, deliveryDate, frozen),
      total: frozen.reduce((t, l) => t + (l.sentTotal ?? 0), 0),
    };
    const byId = new Map(frozen.map((f) => [f.id, f]));
    updateDemo((d) => ({
      ...d,
      orders: { ...d.orders, lines: d.orders.lines.map((l) => byId.get(l.id) ?? l), batches: [...d.orders.batches, batch] },
    }));
    setEditing(null);
    setFlash(
      byEmail
        ? { text: `✓ Ordered from ${supplier.name} and emailed to ${supplier.email}. (Demo: nothing was actually sent.)`, batch }
        : { text: `✓ ${supplier.name} marked as ordered.` },
    );
  }

  function setNoteDone(r: OrderRequest, done: boolean) {
    updateDemo((d) => ({
      ...d,
      orders: {
        ...d.orders,
        requests: d.orders.requests.map((x) => (x.id === r.id ? { ...x, noteOrderedAt: done ? `${today}T${nowHM()}` : null } : x)),
      },
    }));
  }

  return (
    <Page width="2xl">
      <header className="mb-6">
        <button type="button" onClick={onBack} className={buttonCls("secondary")}>
          ← Supplier orders
        </button>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{storeName(storeId)}</h1>
            <p className="text-sm text-slate-500">
              {waitingParts.length === 0 ? "Order review — nothing waiting" : `Order review — ${waitingParts.join(" · ")}`}
            </p>
          </div>
          <select
            aria-label="Switch store"
            value={storeId}
            onChange={(e) => {
              setFlash(null);
              onSwitchStore(e.target.value);
            }}
            className="max-w-[10rem] rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
          >
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {otherWaiting.length > 0 && (
          <p className="mt-1 text-sm text-amber-700">
            Also waiting:{" "}
            {otherWaiting.map(({ store, count }, i) => (
              <span key={store.id}>
                {i > 0 ? " · " : ""}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setFlash(null);
                    onSwitchStore(store.id);
                  }}
                >
                  {store.name} ({count})
                </button>
              </span>
            ))}
          </p>
        )}
      </header>

      {flash && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green-100 px-4 py-3 text-sm text-green-800">
          <span>{flash.text}</span>
          {flash.batch && (
            <button type="button" className="font-medium underline" onClick={() => setPreview(flash.batch!)}>
              View email
            </button>
          )}
        </div>
      )}

      {notes.length > 0 && (
        <section className="mb-4 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">Notes</h2>
            <span className={cx(chip, "bg-slate-100 text-slate-600")}>No supplier</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Free text a kitchen sent with its order. Nothing below covers it — it&apos;s ordered by hand — so tick each one off once you have.
          </p>
          <div className="mt-3 grid gap-3">
            {notes.map((r) => {
              const isPending = notePending(r);
              return (
                <div key={r.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      {r.submittedAt.slice(0, 10)} · {r.submittedAt.slice(11, 16)}
                    </span>
                    {!isPending && <span className={cx(chip, "bg-green-100 text-green-800")}>✓ Ordered</span>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{r.note}</p>
                  <div className="mt-2 flex justify-end">
                    {isPending ? (
                      <button type="button" className={buttonCls("primary", "sm")} onClick={() => setNoteDone(r, true)}>
                        Mark ordered
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        onClick={() => setNoteDone(r, false)}
                      >
                        Undo
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {groups.length === 0 ? (
        <div className="rounded-2xl bg-white p-5 text-sm text-slate-500 shadow-sm">No pending orders for {storeName(storeId)}.</div>
      ) : (
        <div className="grid gap-4">
          {groups.map(({ supplier, lines }) => {
            const first = requestById.get(lines[0].requestId);
            const isEditing = editing === supplier.id;
            return (
              <section key={supplier.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{supplier.name}</h2>
                  <span className={cx(chip, supplier.orderByEmail ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600")}>
                    {supplier.orderByEmail ? "Email" : "Manual"}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-700">{storeName(storeId)}</p>
                    <span className="text-xs text-slate-400">since {first?.submittedAt.slice(11, 16)}</span>
                  </div>

                  {isEditing ? (
                    <EditLines supplierId={supplier.id} storeId={storeId} lines={lines} requestId={lines[0].requestId} />
                  ) : (
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="text-slate-400">
                            <th className="pb-1 pr-2 font-medium">Code</th>
                            <th className="pb-1 pr-2 font-medium">Product</th>
                            <th className="pb-1 text-right font-medium">Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lines.map((l) => {
                            const p = productById(l.productId);
                            return (
                              <tr key={l.id} className="border-t border-slate-100">
                                <td className="py-1 pr-2 text-slate-500">{p?.sku ?? "—"}</td>
                                <td className="py-1 pr-2">{p?.name}</td>
                                <td className="py-1 text-right">{qtyText(l)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {supplier.orderByEmail && (
                    <p className="mt-2 text-xs text-slate-400">
                      Subject: <span className="font-medium text-slate-600">{orderEmailSubject(storeId, nextDelivery(supplier, today))}</span>
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
                      onClick={() => setEditing(isEditing ? null : supplier.id)}
                    >
                      {isEditing ? "Done" : "Edit"}
                    </button>
                    {supplier.orderByEmail && (
                      <button type="button" className={buttonCls("primary", "sm")} onClick={() => order(supplier.id, lines, true)}>
                        Order &amp; send email
                      </button>
                    )}
                    <button
                      type="button"
                      className={supplier.orderByEmail ? buttonCls("secondary", "sm") : buttonCls("primary", "sm")}
                      onClick={() => order(supplier.id, lines, false)}
                    >
                      {supplier.orderByEmail ? "Order without email" : "Mark as ordered"}
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {preview && <EmailPreview batch={preview} onClose={() => setPreview(null)} />}
    </Page>
  );
}

/** The Edit view of one supplier group: change quantities, remove or add lines. */
function EditLines({ supplierId, storeId, lines, requestId }: { supplierId: string; storeId: string; lines: OrderLine[]; requestId: string }) {
  const [drafts, setDrafts] = useState<Record<string, { each: string; ctn: string }>>(() =>
    Object.fromEntries(lines.map((l) => [l.id, { each: l.qtyEach ? String(l.qtyEach) : "", ctn: l.qtyCtn ? String(l.qtyCtn) : "" }])),
  );
  const onGroup = new Set(lines.map((l) => l.productId));
  const addable = PRODUCTS.filter((p) => p.supplierId === supplierId && !onGroup.has(p.id));
  const [addId, setAddId] = useState("");
  const [addEach, setAddEach] = useState("");
  const [addCtn, setAddCtn] = useState("");
  const toQty = (s: string) => (Number.isInteger(Number(s)) && Number(s) > 0 ? Number(s) : 0);
  const box =
    "w-full rounded border border-slate-300 px-1.5 py-1 text-center disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-50";

  function change(fn: (d: DemoData) => DemoData) {
    updateDemo((d) => {
      const next = fn(d);
      return { ...next, orders: withoutEmptyRequests(next.orders) };
    });
  }

  return (
    <>
      <div className="mt-2 grid gap-1">
        <div className="hidden grid-cols-[4.5rem_1fr_4rem_4rem_auto] gap-2 px-1 text-xs font-medium text-slate-400 @md:grid">
          <span>Code</span>
          <span>Product</span>
          <span className="text-center">Unit</span>
          <span className="text-center">Ctn</span>
          <span />
        </div>
        {lines.map((l) => {
          const p = productById(l.productId);
          const d = drafts[l.id] ?? { each: "", ctn: "" };
          const set = (patch: Partial<typeof d>) => setDrafts((all) => ({ ...all, [l.id]: { ...d, ...patch } }));
          return (
            <div
              key={l.id}
              className="grid grid-cols-2 items-center gap-2 border-t border-slate-100 px-1 py-1.5 text-xs @md:grid-cols-[4.5rem_1fr_4rem_4rem_auto]"
            >
              <span className="text-slate-500">{p?.sku ?? "—"}</span>
              <span className="col-span-2 @md:col-span-1">{p?.name}</span>
              <input type="number" min={0} inputMode="numeric" placeholder="0" value={d.each} onChange={(e) => set({ each: e.target.value })} className={box} aria-label={`${p?.name} units`} />
              <input type="number" min={0} inputMode="numeric" placeholder="0" value={d.ctn} disabled={!p?.ctnSize} onChange={(e) => set({ ctn: e.target.value })} className={box} aria-label={`${p?.name} cartons`} />
              <div className="col-span-2 flex justify-end gap-1 @md:col-span-1">
                <button
                  type="button"
                  className="rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-50"
                  onClick={() => {
                    const qtyEach = toQty(d.each);
                    const qtyCtn = p?.ctnSize ? toQty(d.ctn) : 0;
                    if (qtyEach === 0 && qtyCtn === 0) return;
                    change((s) => ({ ...s, orders: { ...s.orders, lines: s.orders.lines.map((x) => (x.id === l.id ? { ...x, qtyEach, qtyCtn } : x)) } }));
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="rounded border border-red-200 px-2 py-1 font-medium text-red-600 hover:bg-red-50"
                  onClick={() => change((s) => ({ ...s, orders: { ...s.orders, lines: s.orders.lines.filter((x) => x.id !== l.id) } }))}
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {addable.length > 0 && (
        <div className="mt-2 grid grid-cols-2 items-center gap-2 border-t border-dashed border-slate-200 pt-2 text-xs @md:grid-cols-[1fr_4rem_4rem_auto]">
          <select value={addId} onChange={(e) => setAddId(e.target.value)} className="col-span-2 rounded border border-slate-300 bg-white px-1.5 py-1 @md:col-span-1" aria-label="Add a product">
            <option value="" disabled>
              + Add a product…
            </option>
            {addable.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input type="number" min={0} inputMode="numeric" placeholder="Unit" value={addEach} onChange={(e) => setAddEach(e.target.value)} className={box} aria-label="New line units" />
          <input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="Ctn"
            value={addCtn}
            disabled={addId !== "" && !productById(addId)?.ctnSize}
            onChange={(e) => setAddCtn(e.target.value)}
            className={box}
            aria-label="New line cartons"
          />
          <button
            type="button"
            className="col-span-2 justify-self-start rounded border border-slate-300 bg-white px-2 py-1 font-medium hover:bg-slate-50 @md:col-span-1 @md:justify-self-auto"
            onClick={() => {
              const p = productById(addId);
              const qtyEach = toQty(addEach);
              const qtyCtn = p?.ctnSize ? toQty(addCtn) : 0;
              if (!p || (qtyEach === 0 && qtyCtn === 0)) return;
              const line: OrderLine = { id: newId("line"), requestId, storeId, productId: p.id, qtyEach, qtyCtn, sentAt: null, batchId: null, sentTotal: null };
              change((s) => ({ ...s, orders: { ...s.orders, lines: [...s.orders.lines, line] } }));
              setDrafts((all) => ({ ...all, [line.id]: { each: qtyEach ? String(qtyEach) : "", ctn: qtyCtn ? String(qtyCtn) : "" } }));
              setAddId("");
              setAddEach("");
              setAddCtn("");
            }}
          >
            Add
          </button>
        </div>
      )}
    </>
  );
}

function EmailPreview({ batch, onClose }: { batch: OrderBatch; onClose: () => void }) {
  const supplier = supplierById(batch.supplierId);
  return (
    <Modal title="Order email" onClose={onClose}>
      <p className="-mt-2 mb-3 text-xs text-slate-500">What the real system emails the supplier. The demo sends nothing.</p>
      <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 text-slate-500">To</dt>
          <dd className="min-w-0 break-all">{supplier.email}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 text-slate-500">Subject</dt>
          <dd className="font-medium">{batch.subject}</dd>
        </div>
      </dl>
      <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 p-3 font-sans text-sm">{batch.body}</pre>
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onClose} className={buttonCls("primary")}>
          Done
        </button>
      </div>
    </Modal>
  );
}
