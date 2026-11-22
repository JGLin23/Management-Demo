"use client";

import { useState } from "react";
import { can } from "@/lib/access";
import { money } from "@/lib/cash";
import { nowHM, shortDate, todayISO } from "@/lib/dates";
import {
  cutoffText,
  lineTotal,
  nextDelivery,
  PRODUCTS,
  productById,
  qtyText,
  supplierById,
  SUPPLIERS,
  type OrderLine,
  type OrderRequest,
} from "@/lib/orders";
import { newId } from "@/lib/random";
import { storeName } from "@/lib/stores";
import { updateDemo, useDemoData } from "@/components/demo-data";
import { StorePicker, usePersona, useStoreScope } from "@/components/persona";
import { buttonCls, Card, cx, inputCls, Notice, Page, PageHeader, Pill, RoleTag, selectCls } from "@/components/ui";

type Qty = { each: string; ctn: string };

function toInt(raw: string): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

const qtyCls =
  "w-full rounded-lg border border-slate-300 px-1 py-1.5 text-center tabular disabled:cursor-not-allowed disabled:bg-slate-100 @md:px-2";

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
    // One submission = one request: its lines and its note travel together.
    const request: OrderRequest = {
      id: newId("req"),
      storeId,
      submittedAt: `${today}T${nowHM()}`,
      submittedBy: persona.short,
      note: note.trim(),
      noteOrderedAt: null,
    };
    const lines: OrderLine[] = chosen.map((l) => ({
      id: newId("line"),
      requestId: request.id,
      storeId,
      productId: l.productId,
      qtyEach: l.qtyEach,
      qtyCtn: l.qtyCtn,
      sentAt: null,
      batchId: null,
      sentTotal: null,
    }));
    updateDemo((d) => ({
      ...d,
      orders: { ...d.orders, requests: [...d.orders.requests, request], lines: [...d.orders.lines, ...lines] },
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
            {!can(persona, "orders.dispatch") && <RoleTag>Queue: owner</RoleTag>}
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
        <div className="sticky top-0 z-20 mt-1 flex flex-col gap-2 bg-white py-2 @md:flex-row">
          <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className={cx(selectCls, "@md:w-56")} aria-label="Supplier">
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

        <div className="sticky bottom-0 z-20 mt-4 flex flex-col gap-2 border-t border-slate-200 bg-white pb-4 pt-3 @md:flex-row @md:items-center @md:justify-between">
          <span className="text-sm text-slate-600">
            {chosen.length} item{chosen.length === 1 ? "" : "s"} · est. <strong className="tabular">{money(estimate)}</strong>
          </span>
          <button type="button" onClick={submit} className={cx(buttonCls("primary"), "w-full @md:w-auto")}>
            Send order
          </button>
        </div>
      </section>

      <div className="mt-4 grid gap-4 @md:grid-cols-2">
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
