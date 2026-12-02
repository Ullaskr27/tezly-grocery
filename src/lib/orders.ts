import "server-only";
import { ORDER_SIM_SECONDS } from "./config";
import { priceCartAt, resolveLocation } from "./catalog";
import { simulateStatus, STAGE_TEXT, STAGES } from "./orderSim";
import { supabaseAdmin } from "./supabase/server";
import type { Bill, CartLine, OrderStatus } from "./types";

export class CheckoutError extends Error {
  constructor(
    message: string,
    public code: "not_serviceable" | "cart_empty" | "cart_changed" | "bad_address" | "session_invalid",
    public extra?: unknown,
  ) {
    super(message);
  }
}

export async function createPaymentSession(userId: string, addressId: number, lines: CartLine[], opts: { tip?: number; donate?: boolean }) {
  const admin = supabaseAdmin();
  const { data: address } = await admin.from("addresses").select("*").eq("id", addressId).eq("user_id", userId).maybeSingle();
  if (!address) throw new CheckoutError("Address not found", "bad_address");

  const loc = await resolveLocation(address.lat, address.lng);
  if (!loc.store) throw new CheckoutError("We don't deliver to this address yet", "not_serviceable");

  const priced = await priceCartAt(loc.store.id, lines, opts);
  if (priced.bill.lines.length === 0) throw new CheckoutError("Your cart is empty at this store", "cart_empty", priced);
  if (priced.dropped.length > 0 || priced.outcomes.some((o) => o.status === "capped")) {
    // The client must show the change and confirm the new cart first.
    throw new CheckoutError("Some items changed at this store", "cart_changed", priced);
  }

  const { data: session, error } = await admin
    .from("payment_sessions")
    .insert({
      user_id: userId,
      store_id: loc.store.id,
      address_id: addressId,
      lines: priced.bill.lines.map((l) => ({ variant_id: l.variantId, qty: l.qty })),
      bill: priced.bill,
      amount: priced.bill.grandTotal,
    })
    .select("id,amount,expires_at")
    .single();
  if (error) throw error;
  return { sessionId: session.id as string, amount: Number(session.amount), expiresAt: session.expires_at as string, bill: priced.bill, etaMinutes: loc.etaMinutes };
}

export async function payAndPlaceOrder(userId: string, sessionId: string, paymentMode: string) {
  const admin = supabaseAdmin();
  const { data: s } = await admin.from("payment_sessions").select("*").eq("id", sessionId).eq("user_id", userId).maybeSingle();
  if (!s || s.status !== "open" || new Date(s.expires_at) < new Date()) {
    throw new CheckoutError("Payment session expired. Please try again.", "session_invalid");
  }
  const { data: address } = await admin.from("addresses").select("*").eq("id", s.address_id).single();
  const { data: store } = await admin.from("stores").select("id,prep_minutes,stress_level").eq("id", s.store_id).single();
  const { data: riders } = await admin.from("riders").select("id");
  const rider = riders?.length ? riders[Math.floor(Math.random() * riders.length)].id : null;
  const bill = s.bill as Bill;

  const { data: order, error } = await admin
    .from("orders")
    .insert({
      user_id: userId,
      store_id: s.store_id,
      address_snapshot: { label: address.label, line1: address.line1, area: address.area, lat: address.lat, lng: address.lng },
      bill,
      payment_mode: paymentMode,
      status: "placed",
      rider_id: rider,
      eta_minutes: Math.max(8, (store?.prep_minutes ?? 4) + 8),
    })
    .select("id")
    .single();
  if (error) throw error;

  await admin.from("order_lines").insert(
    bill.lines.map((l) => ({
      order_id: order.id,
      variant_id: l.variantId,
      name: l.name,
      unit_label: l.unit,
      emoji: l.emoji,
      qty: l.qty,
      unit_price: l.unitPrice,
      mrp: l.mrp,
    })),
  );
  await admin.from("order_events").insert({ order_id: order.id, status: "placed", note: `Paid via ${paymentMode}` });
  await admin.from("payment_sessions").update({ status: "paid" }).eq("id", sessionId);

  // Decrement stock (simple read-modify-write; fine for a demo).
  for (const l of bill.lines) {
    const { data: inv } = await admin.from("inventory").select("stock").eq("store_id", s.store_id).eq("variant_id", l.variantId).single();
    if (inv) await admin.from("inventory").update({ stock: Math.max(0, inv.stock - l.qty) }).eq("store_id", s.store_id).eq("variant_id", l.variantId);
  }
  return { orderId: order.id as number };
}

export async function getOrder(userId: string, orderId: number) {
  const admin = supabaseAdmin();
  const { data: o } = await admin
    .from("orders")
    .select("*, order_lines(*), order_events(status,at,note), riders(name,rating), stores(name)")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!o) return null;

  let status = o.status as OrderStatus;
  let refreshAfterMs: number | null = null;
  let minutesLeft = 0;
  if (status !== "cancelled") {
    const sim = simulateStatus(new Date(o.placed_at), new Date(), ORDER_SIM_SECONDS);
    refreshAfterMs = sim.refreshAfterMs;
    minutesLeft = sim.minutesLeft;
    if (STAGES.indexOf(sim.status) > STAGES.indexOf(status)) {
      // Record each stage we skipped past so the timeline is complete.
      const newStages = STAGES.slice(STAGES.indexOf(status) + 1, sim.stageIndex + 1);
      const placed = new Date(o.placed_at).getTime();
      await admin.from("order_events").insert(
        newStages.map((st) => ({
          order_id: o.id,
          status: st,
          at: new Date(placed + STAGES.indexOf(st) * ORDER_SIM_SECONDS * 1000).toISOString(),
        })),
      );
      status = sim.status;
      await admin
        .from("orders")
        .update({ status, delivered_at: status === "delivered" ? new Date().toISOString() : null })
        .eq("id", o.id);
      o.order_events.push(...newStages.map((st) => ({ status: st, at: new Date(placed + STAGES.indexOf(st) * ORDER_SIM_SECONDS * 1000).toISOString(), note: null })));
    }
  }
  return {
    id: o.id as number,
    status,
    statusText: STAGE_TEXT[status],
    placedAt: o.placed_at as string,
    deliveredAt: o.delivered_at as string | null,
    bill: o.bill as Bill,
    paymentMode: o.payment_mode as string,
    address: o.address_snapshot as { label: string; line1: string; area: string },
    storeName: (o.stores as { name: string } | null)?.name ?? "",
    rider: o.riders as { name: string; rating: number } | null,
    lines: o.order_lines as { variant_id: number; name: string; unit_label: string; emoji: string; qty: number; unit_price: number }[],
    events: (o.order_events as { status: OrderStatus; at: string; note: string | null }[]).sort((a, b) => a.at.localeCompare(b.at)),
    refreshAfterMs,
    minutesLeft,
  };
}

export type OrderView = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

export async function listOrders(userId: string, limit = 20, before?: string) {
  const admin = supabaseAdmin();
  let q = admin
    .from("orders")
    .select("id,status,placed_at,bill,order_lines(name,emoji,qty)")
    .eq("user_id", userId)
    .order("placed_at", { ascending: false })
    .limit(limit);
  if (before) q = q.lt("placed_at", before);
  const { data } = await q;
  return (data ?? []).map((o) => ({
    id: o.id as number,
    status: o.status as OrderStatus,
    placedAt: o.placed_at as string,
    total: (o.bill as Bill).grandTotal,
    items: o.order_lines as { name: string; emoji: string; qty: number }[],
  }));
}

export async function cancelOrder(userId: string, orderId: number) {
  const order = await getOrder(userId, orderId);
  if (!order) return { ok: false, reason: "not_found" as const };
  if (order.status !== "placed" && order.status !== "confirmed") return { ok: false, reason: "too_late" as const };
  const admin = supabaseAdmin();
  await admin.from("orders").update({ status: "cancelled" }).eq("id", orderId);
  await admin.from("order_events").insert({ order_id: orderId, status: "cancelled", note: "Cancelled by customer" });
  return { ok: true as const };
}
