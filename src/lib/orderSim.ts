import type { OrderStatus } from "./types";

export const STAGES: OrderStatus[] = ["placed", "confirmed", "packing", "out_for_delivery", "arrived", "delivered"];

export const STAGE_TEXT: Record<OrderStatus, string> = {
  placed: "Order placed",
  confirmed: "Store accepted your order",
  packing: "Packing your items",
  out_for_delivery: "On the way",
  arrived: "Rider has arrived",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// The stage is derived from the time since the order was placed, so no background worker is needed.
export function simulateStatus(placedAt: Date, now: Date, stageSeconds: number): {
  status: OrderStatus;
  stageIndex: number;
  refreshAfterMs: number | null;
  minutesLeft: number;
} {
  const elapsed = Math.max(0, (now.getTime() - placedAt.getTime()) / 1000);
  const idx = Math.min(STAGES.length - 1, Math.floor(elapsed / stageSeconds));
  const status = STAGES[idx];
  const totalSeconds = stageSeconds * (STAGES.length - 1);
  const finished = status === "delivered";
  return {
    status,
    stageIndex: idx,
    refreshAfterMs: finished ? null : Math.min(10_000, stageSeconds * 1000),
    minutesLeft: finished ? 0 : Math.max(1, Math.ceil((totalSeconds - elapsed) / 60)),
  };
}

export function canCancel(status: OrderStatus): boolean {
  return status === "placed" || status === "confirmed";
}
