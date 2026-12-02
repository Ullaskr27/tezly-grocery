import "server-only";
import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { cancelOrder, type OrderView } from "../orders";
import { supabaseAdmin } from "../supabase/server";
import { buildAgentGraph, ctxFrom } from "./graph";
import { chatModel, isRefusal, textOf } from "./model";
import type { ChatTurn } from "./shopping-agent";

export interface SupportCtx {
  userId: string;
  order: OrderView;
  ticketId: number | null;
}

/** Fixed business rule, not model judgement. */
export function refundDecision(order: Pick<OrderView, "status" | "bill" | "deliveredAt">, amount: number): "auto_approved" | "needs_review" {
  const recent = order.deliveredAt ? Date.now() - new Date(order.deliveredAt).getTime() < 48 * 3600_000 : false;
  return order.status === "delivered" && recent && amount <= Math.min(100, order.bill.itemsTotal) ? "auto_approved" : "needs_review";
}

const supportTools = [
  tool(
    async ({ issue_type, details, affected_items, proposed_refund }, config) => {
      const ctx = ctxFrom<SupportCtx>(config);
      const refund = Math.max(0, Math.min(proposed_refund, ctx.order.bill.grandTotal));
      const status = refund > 0 ? refundDecision(ctx.order, refund) : "open";
      const { data, error } = await supabaseAdmin()
        .from("support_tickets")
        .insert({
          order_id: ctx.order.id,
          user_id: ctx.userId,
          issue_type,
          details: `${details}${affected_items.length ? `\nItems: ${affected_items.join(", ")}` : ""}`,
          proposed_refund: refund,
          status,
        })
        .select("id")
        .single();
      if (error) return `error: ${error.message}`;
      ctx.ticketId = data.id;
      return JSON.stringify({
        ticket: data.id,
        status,
        refund,
        message:
          status === "auto_approved"
            ? `Refund of ₹${refund} approved to the original payment method.`
            : status === "needs_review"
              ? "A support specialist will review the refund within 24 hours."
              : "Issue recorded.",
      });
    },
    {
      name: "report_issue",
      description:
        "File a support ticket for this order. Propose a refund only for missing, damaged or wrong items, " +
        "equal to the price of those items. Tell the shopper the result exactly as returned.",
      schema: z.object({
        issue_type: z.enum(["missing_item", "damaged_item", "wrong_item", "late_delivery", "quality", "other"]),
        details: z.string(),
        affected_items: z.array(z.string()),
        proposed_refund: z.number().min(0),
      }),
    },
  ),
  tool(
    async (_input, config) => {
      const ctx = ctxFrom<SupportCtx>(config);
      const res = await cancelOrder(ctx.userId, ctx.order.id);
      return res.ok ? "cancelled" : `not_cancelled: ${res.reason === "too_late" ? "the order is already packed or on the way" : "order not found"}`;
    },
    {
      name: "cancel_order",
      description: "Cancel this order. Only possible before it is packed. Ask the shopper to confirm first.",
      schema: z.object({}),
    },
  ),
];

const SYSTEM = `You are Tezly's order support assistant. You help with one order: delivery status,
missing/damaged/wrong items, refunds and cancellations.
- Use the order details below; don't guess facts that aren't there.
- For item problems, confirm which items, then call report_issue with a refund equal to their price.
- Cancellation is only possible before packing; confirm before calling cancel_order.
- Be short, warm and specific. Amounts in ₹.`;

function orderContext(o: OrderView) {
  return [
    `Order #${o.id} — status: ${o.statusText}${o.minutesLeft ? ` (about ${o.minutesLeft} min left)` : ""}`,
    `Placed: ${o.placedAt}${o.deliveredAt ? `, delivered: ${o.deliveredAt}` : ""}`,
    `Store: ${o.storeName}. Rider: ${o.rider?.name ?? "not assigned"}. Paid via ${o.paymentMode}.`,
    `Items: ${o.lines.map((l) => `${l.qty} x ${l.name} ${l.unit_label} @ ₹${l.unit_price}`).join("; ")}`,
    `Bill: items ₹${o.bill.itemsTotal}, fees ₹${(o.bill.deliveryFee + o.bill.handlingFee + o.bill.smallCartFee + o.bill.surgeFee).toFixed(2)}, total ₹${o.bill.grandTotal}`,
  ].join("\n");
}

let graphInstance: ReturnType<typeof buildAgentGraph> | null = null;
/** Built on first use so the app runs without an API key until AI is actually called. */
const getGraph = () => (graphInstance ??= buildAgentGraph({
  model: chatModel({ effort: "medium", maxTokens: 4000 }),
  tools: supportTools,
  systemPrompt: (config) => `${SYSTEM}\n\n${orderContext(ctxFrom<SupportCtx>(config).order)}`,
}));

export async function runSupportAgent(history: ChatTurn[], userId: string, order: OrderView) {
  const ctx: SupportCtx = { userId, order, ticketId: null };
  const messages: BaseMessage[] = history.slice(-12).map((t) => (t.role === "user" ? new HumanMessage(t.content) : new AIMessage(t.content)));
  const result = await getGraph().invoke({ messages }, { configurable: { ctx }, recursionLimit: 10 });
  const last = result.messages[result.messages.length - 1];
  return { reply: isRefusal(last) ? "Sorry, I can't help with that. Please contact support." : textOf(last) || "Done.", ticketId: ctx.ticketId };
}
