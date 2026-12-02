"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { ChatBox } from "@/components/chat";
import { rupees, useApp, useCart } from "@/components/providers";
import type { OrderView } from "@/lib/orders";
import { STAGE_TEXT, STAGES } from "@/lib/orderSim";

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { aiEnabled } = useApp();
  const cart = useCart();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/orders/${id}`);
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    setOrder(data);
    return data as OrderView;
  }, [id]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      const o = await load();
      if (!stopped && o?.refreshAfterMs) timer = setTimeout(tick, o.refreshAfterMs);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [load]);

  async function cancel() {
    if (!confirm("Cancel this order?")) return;
    const res = await fetch(`/api/orders/${id}`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) return alert(data.error);
    load();
  }

  function reorder() {
    if (!order) return;
    for (const l of order.lines) cart.setQty({ variantId: l.variant_id, name: l.name, price: Number(l.unit_price), emoji: l.emoji, unit: l.unit_label }, l.qty);
    alert("Items added to your cart.");
  }

  if (error) return <p className="py-20 text-center text-zinc-600">{error === "needs_login" ? "Please log in to see this order." : error}</p>;
  if (!order) return <p className="py-20 text-center text-zinc-500">Loading order…</p>;

  const live = order.status !== "delivered" && order.status !== "cancelled";
  const stageIdx = STAGES.indexOf(order.status);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/orders" className="text-sm text-zinc-500">
        ← My orders
      </Link>

      <section className={`rounded-2xl p-5 text-white ${order.status === "cancelled" ? "bg-zinc-500" : "bg-brand"}`}>
        <p className="text-sm opacity-90">Order #{order.id}</p>
        <h1 className="text-2xl font-bold">
          {live ? `Arriving in ~${order.minutesLeft} min` : order.status === "delivered" ? "Delivered ✓" : "Cancelled"}
        </h1>
        <p className="opacity-90">{order.statusText}</p>
        {order.status !== "cancelled" && (
          <div className="mt-4 flex gap-1" aria-label="Progress">
            {STAGES.slice(1).map((s, i) => (
              <div key={s} className={`h-1.5 flex-1 rounded-full ${i + 1 <= stageIdx ? "bg-white" : "bg-white/30"}`} title={STAGE_TEXT[s]} />
            ))}
          </div>
        )}
      </section>

      {order.rider && order.status !== "cancelled" && (
        <section className="flex items-center gap-3 rounded-2xl bg-white p-4">
          <span className="text-3xl">🛵</span>
          <div>
            <p className="font-semibold">{order.rider.name} is your delivery partner</p>
            <p className="text-sm text-zinc-500">★ {order.rider.rating} · from {order.storeName}</p>
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-white p-4">
        <h2 className="mb-2 font-bold">Timeline</h2>
        <ol className="space-y-2 text-sm">
          {order.events.map((e, i) => (
            <li key={i} className="flex justify-between">
              <span>{STAGE_TEXT[e.status] ?? e.status}</span>
              <span className="text-zinc-500">{new Date(e.at).toLocaleTimeString("en-IN", { timeStyle: "short" })}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl bg-white p-4 text-sm">
        <h2 className="mb-2 font-bold">{order.lines.length} item(s)</h2>
        {order.lines.map((l) => (
          <div key={l.variant_id} className="flex justify-between py-1">
            <span>
              {l.emoji} {l.qty} × {l.name} <span className="text-zinc-500">{l.unit_label}</span>
            </span>
            <span>{rupees(Number(l.unit_price) * l.qty)}</span>
          </div>
        ))}
        <div className="mt-2 space-y-1 border-t border-zinc-100 pt-2 text-zinc-600">
          <div className="flex justify-between">
            <span>Items</span>
            <span>{rupees(order.bill.itemsTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Fees</span>
            <span>{rupees(order.bill.deliveryFee + order.bill.handlingFee + order.bill.smallCartFee + order.bill.surgeFee)}</span>
          </div>
          {order.bill.tip > 0 && (
            <div className="flex justify-between">
              <span>Tip</span>
              <span>{rupees(order.bill.tip)}</span>
            </div>
          )}
        </div>
        <div className="mt-2 flex justify-between border-t border-zinc-100 pt-2 font-bold">
          <span>Paid via {order.paymentMode}</span>
          <span>{rupees(order.bill.grandTotal)}</span>
        </div>
        <p className="mt-3 text-zinc-600">
          Delivering to <b>{order.address.label}</b>: {order.address.line1}
          {order.address.area ? `, ${order.address.area}` : ""}
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <button onClick={reorder} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white">
          Reorder
        </button>
        {(order.status === "placed" || order.status === "confirmed") && (
          <button onClick={cancel} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">
            Cancel order
          </button>
        )}
        {aiEnabled && (
          <button onClick={() => setSupportOpen((v) => !v)} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            {supportOpen ? "Close help" : "Need help with this order?"}
          </button>
        )}
      </div>

      {supportOpen && (
        <section className="h-[28rem] overflow-hidden rounded-2xl border border-violet-200 bg-zinc-50">
          <ChatBox
            intro={`Hi! I can help with order #${order.id}: missing or damaged items, refunds, delivery status or cancelling.`}
            suggestions={["An item was missing", "Where is my order?", "One item was damaged", "Cancel my order"]}
            send={async (history) => {
              const res = await fetch("/api/ai/support", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ orderId: order.id, messages: history }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error);
              load();
              return data.reply;
            }}
          />
        </section>
      )}
    </div>
  );
}
