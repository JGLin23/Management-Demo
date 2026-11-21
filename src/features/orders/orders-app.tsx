"use client";

import Link from "next/link";
import { useState } from "react";
import { can } from "@/lib/access";
import { money } from "@/lib/cash";
import { addDays, mondayOf, nowHM, shortDate, todayISO } from "@/lib/dates";
import {
  cutoffText,
  lineTotal,
  nextDelivery,
  orderEmailBody,
  orderEmailSubject,
  PRODUCTS,
  productById,
  qtyText,
  supplierById,
  SUPPLIERS,
  type OrderBatch,
  type OrderLine,
} from "@/lib/orders";
import { newId } from "@/lib/random";
import { STORES, storeName } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { Modal } from "@/components/modal";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { buttonCls, Card, cx, inputCls, Notice, Page, PageHeader, Pill, RoleTag, selectCls } from "@/components/ui";

type Qty = { each: string; ctn: string };

function toInt(raw: string): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

const qtyCls =
  "w-full rounded-lg border border-slate-300 px-1 py-1.5 text-center tabular disabled:cursor-not-allowed disabled:bg-slate-100 sm:px-2";

// ------------------------------------------------------------ store order page

export function StoreOrder() {
  const data = useDemoData();
  const persona = usePersona();
  const { storeId } = useStoreScope();
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, Qty>>({});
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const today = todayISO();

  const products = PRODUCTS.filter(
    (p) =>
      (supplierFilter === "all" || p.supplierId === supplierFilter) &&
      (search.trim() === "" || p.name.toLowerCase().includes(search.trim().toLowerCase())),
  );
  const chosen = Object.entries(qty)
    .map(([productId, q]) => ({ productId, qtyEach: toInt(q.each), qtyCtn: toInt(q.ctn) }))
    .filter((l) => l.qtyEach > 0 || l.qtyCtn > 0);
  const estimate = chosen.reduce((t, l) => t + lineTotal(l), 0);

  function submit() {
    if (chosen.length === 0 && note.trim() === "") {
      setMessage({ tone: "red", text: "Add a quantity for at least one product, or a note." });
      return;
    }
    const stamp = `${today}T${nowHM()}`;
    const lines: OrderLine[] = chosen.map((l) => ({
      id: newId("line"),
      storeId,
      productId: l.productId,
      qtyEach: l.qtyEach,
      qtyCtn: l.qtyCtn,
      submittedAt: stamp,
      submittedBy: persona.short,
      sentAt: null,
      batchId: null,
      sentTotal: null,
    }));
    updateDemo((d) => ({
      ...d,
      orders: {
        ...d.orders,
        lines: [...d.orders.lines, ...lines],
        notes: note.trim()
          ? [...d.orders.notes, { id: newId("note"), storeId, text: note.trim(), submittedAt: stamp, submittedBy: persona.short }]
          : d.orders.notes,
      },
    }));
    setQty({});
    setNote("");
    setMessage({ tone: "green", text: `✓ Order sent to head office: ${lines.length} item${lines.length === 1 ? "" : "s"}${note.trim() ? " and a note" : ""}.` });
  }

  const myPending = data.orders.lines.filter((l) => l.storeId === storeId && l.sentAt === null);
  const myBatches = data.orders.batches
    .filter((b) => b.storeId === storeId)
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    .slice(0, 8);

  return (
    <Page width="2xl">
      <PageHeader
        back={{ href: "/", label: "Menu" }}
        title={storeName(storeId)}
        subtitle={`Supplier order · ${today}`}
        actions={
          <>
            <StorePicker />
            {can(persona, "orders.dispatch") ? (
              <Link href="/orders/queue" className={buttonCls("secondary")}>
                Office queue →
              </Link>
            ) : (
              <RoleTag>Queue: owner</RoleTag>
            )}
          </>
        }
      />

      {message && (
        <div className="mb-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      <section className="rounded-2xl bg-white px-5 pb-0 pt-5 shadow-sm">
        <h2 className="font-semibold">Add order</h2>
        <p className="text-xs text-slate-500">Fill in a unit or carton quantity for anything you need. Head office sends it on to each supplier.</p>
        <div className="sticky top-0 z-20 mt-1 flex flex-col gap-2 bg-white py-2 sm:flex-row">
          <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className={cx(selectCls, "sm:w-56")} aria-label="Supplier">
            <option value="all">All suppliers</option>
            {SUPPLIERS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products…"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-2 space-y-5">
          {SUPPLIERS.filter((s) => products.some((p) => p.supplierId === s.id)).map((s) => (
            <div key={s.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <h3 className="text-sm font-semibold">{s.name}</h3>
                <p className="text-xs text-slate-500">
                  Next delivery <span className="font-medium text-slate-700">{shortDate(nextDelivery(s, today))}</span>
                </p>
              </div>
              <p className="mb-1 text-xs text-slate-400">{cutoffText(s)}</p>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-slate-500">
                    <th className="pb-1 pr-2 font-medium">Product</th>
                    <th className="w-20 pb-1 pr-2 text-center font-medium">Unit</th>
                    <th className="w-20 pb-1 text-center font-medium">Ctn</th>
                  </tr>
                </thead>
                <tbody>
                  {products
                    .filter((p) => p.supplierId === s.id)
                    .map((p) => {
                      const q = qty[p.id] ?? { each: "", ctn: "" };
                      const set = (patch: Partial<Qty>) => setQty((all) => ({ ...all, [p.id]: { ...q, ...patch } }));
                      return (
                        <tr key={p.id} className="border-t border-slate-100">
                          <td className="py-1.5 pr-2">
                            <span className="font-medium">{p.name}</span>
                            <span className="block truncate text-xs text-slate-500">
                              {p.unit} {money(p.priceEach)}
                              {p.ctnSize ? ` · ctn of ${p.ctnSize} ${money(p.priceCtn!)}` : ""}
                            </span>
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={q.each}
                              aria-label={`${p.name} units`}
                              onChange={(e) => set({ each: e.target.value })}
                              className={cx(qtyCls, toInt(q.each) > 0 && "border-slate-900 font-semibold")}
                            />
                          </td>
                          <td className="py-1.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={q.ctn}
                              disabled={!p.ctnSize}
                              aria-label={`${p.name} cartons`}
                              onChange={(e) => set({ ctn: e.target.value })}
                              className={cx(qtyCls, toInt(q.ctn) > 0 && "border-slate-900 font-semibold")}
                            />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ))}
          {products.length === 0 && <p className="text-sm text-slate-500">No products match.</p>}
        </div>

        <label className="mt-5 block">
          <span className="text-sm font-medium">Note for head office</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={cx(inputCls, "text-sm")} placeholder="Anything not in the catalogue…" />
        </label>

        <div className="sticky bottom-0 z-20 mt-4 flex flex-col gap-2 border-t border-slate-200 bg-white pb-4 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-slate-600">
            {chosen.length} item{chosen.length === 1 ? "" : "s"} · est. <strong className="tabular">{money(estimate)}</strong>
          </span>
          <button type="button" onClick={submit} className={cx(buttonCls("primary"), "w-full sm:w-auto")}>
            Send order
          </button>
        </div>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card title="Waiting at head office" description="Not sent to a supplier yet">
          {myPending.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing waiting.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {myPending.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">{productById(l.productId)?.name}</span>
                  <span className="shrink-0 text-slate-500">{qtyText(l)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Orders sent">
          {myBatches.length === 0 ? (
            <p className="text-sm text-slate-400">No orders sent yet.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {myBatches.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate">{supplierById(b.supplierId).name}</span>
                    <span className="block text-xs text-slate-500">Delivery {shortDate(b.deliveryDate)}</span>
                  </span>
                  <Pill tone="green">✓ Ordered</Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}

// ------------------------------------------------------------ office queue (owner)

export function OfficeQueue() {
  const data = useDemoData();
  const [preview, setPreview] = useState<OrderBatch | null>(null);
  const today = todayISO();
  const pending = data.orders.lines.filter((l) => l.sentAt === null);

  // Never merged across stores: each store's order goes to a supplier on its own.
  const groups: { storeId: string; supplierId: string; lines: OrderLine[] }[] = [];
  for (const store of STORES) {
    for (const s of SUPPLIERS) {
      const lines = pending.filter((l) => l.storeId === store.id && productById(l.productId)?.supplierId === s.id);
      if (lines.length) groups.push({ storeId: store.id, supplierId: s.id, lines });
    }
  }
  const notes = data.orders.notes.filter((n) => n.submittedAt.slice(0, 10) >= addDays(today, -2));
  const weekStart = mondayOf(today);

  function send(storeId: string, supplierId: string, lines: OrderLine[]) {
    const supplier = supplierById(supplierId);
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
      subject: orderEmailSubject(storeId, deliveryDate),
      body: orderEmailBody(supplier, storeId, deliveryDate, frozen),
      total: frozen.reduce((t, l) => t + (l.sentTotal ?? 0), 0),
    };
    const byId = new Map(frozen.map((f) => [f.id, f]));
    updateDemo((d) => ({
      ...d,
      orders: {
        ...d.orders,
        lines: d.orders.lines.map((l) => byId.get(l.id) ?? l),
        batches: [...d.orders.batches, batch],
      },
    }));
    setPreview(batch);
  }

  function removeLine(id: string) {
    updateDemo((d) => ({ ...d, orders: { ...d.orders, lines: d.orders.lines.filter((l) => l.id !== id) } }));
  }

  return (
    <Page width="4xl">
      <PageHeader
        back={{ href: "/orders", label: "Supplier orders" }}
        title="Office queue"
        subtitle={`${pending.length} item${pending.length === 1 ? "" : "s"} waiting, grouped by store and supplier`}
      />

      {notes.length > 0 && (
        <section className="mb-4 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold text-slate-600">Notes from stores</h2>
          <ul className="space-y-2 text-sm">
            {notes.map((n) => (
              <li key={n.id} className="flex flex-wrap items-baseline gap-2">
                <Pill tone="amber">{storeName(n.storeId)}</Pill>
                <span>{n.text}</span>
                <span className="text-xs text-slate-400">
                  {n.submittedBy} · {n.submittedAt.slice(11, 16)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.length === 0 && (
        <div className="rounded-2xl bg-white p-5 text-sm text-slate-500 shadow-sm">
          Nothing waiting. Place an order from a store&apos;s order page to see it arrive here.
        </div>
      )}

      <div className="space-y-6">
        {STORES.filter((s) => groups.some((g) => g.storeId === s.id)).map((store) => (
          <section key={store.id}>
            <h2 className="mb-2 text-lg font-semibold">{store.name}</h2>
            <div className="grid gap-4">
              {groups
                .filter((g) => g.storeId === store.id)
                .map((g) => {
                  const supplier = supplierById(g.supplierId);
                  const total = g.lines.reduce((t, l) => t + lineTotal(l), 0);
                  return (
                    <div key={g.supplierId} className="rounded-2xl bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold">{supplier.name}</h3>
                          <p className="text-xs text-slate-500">
                            {supplier.email} · arrives {shortDate(nextDelivery(supplier, today))}
                          </p>
                        </div>
                        <button type="button" className={buttonCls("primary", "sm")} onClick={() => send(g.storeId, g.supplierId, g.lines)}>
                          Order
                        </button>
                      </div>
                      <table className="mt-3 w-full text-left text-sm">
                        <thead>
                          <tr className="text-xs text-slate-500">
                            <th className="pb-1 pr-2 font-medium">Product</th>
                            <th className="pb-1 pr-2 font-medium">Qty</th>
                            <th className="pb-1 pr-2 text-right font-medium">Est.</th>
                            <th className="pb-1" />
                          </tr>
                        </thead>
                        <tbody>
                          {g.lines.map((l) => (
                            <tr key={l.id} className="border-t border-slate-100">
                              <td className="py-1.5 pr-2">
                                {productById(l.productId)?.name}
                                <span className="ml-2 text-xs font-normal text-slate-400">
                                  {l.submittedBy} · {l.submittedAt.slice(11, 16)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap py-1.5 pr-2">{qtyText(l)}</td>
                              <td className="whitespace-nowrap py-1.5 pr-2 text-right tabular">{money(lineTotal(l))}</td>
                              <td className="py-1.5 text-right">
                                <button type="button" onClick={() => removeLine(l.id)} className="text-xs font-medium text-red-600 hover:underline">
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-right text-sm text-slate-500">
                        Estimate <span className="font-semibold text-slate-900 tabular">{money(total)}</span>
                      </p>
                    </div>
                  );
                })}
            </div>
          </section>
        ))}
      </div>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-600">Sent this week · since {shortDate(weekStart)}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {STORES.map((s) => {
          const total = data.orders.batches.filter((b) => b.storeId === s.id && b.sentAt.slice(0, 10) >= weekStart).reduce((t, b) => t + b.total, 0);
          return (
            <div key={s.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium">{s.name}</p>
              <p className="mt-1 text-xl font-semibold tabular">{money(total)}</p>
              <p className="text-xs text-slate-500">at the prices frozen when sent</p>
            </div>
          );
        })}
      </div>

      {preview && <EmailPreview batch={preview} onClose={() => setPreview(null)} />}
    </Page>
  );
}

function EmailPreview({ batch, onClose }: { batch: OrderBatch; onClose: () => void }) {
  const supplier = supplierById(batch.supplierId);
  return (
    <Modal title="✓ Marked as ordered" onClose={onClose}>
      <p className="-mt-2 mb-3 text-xs text-slate-500">In the real system this email goes to the supplier. The demo sends nothing.</p>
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
