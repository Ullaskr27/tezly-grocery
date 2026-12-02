import type { Bill, BillLine, CartLine, LineOutcome, PricingRules } from "./types";

export const DEFAULT_RULES: PricingRules = {
  delivery: { fee: 35, freeAbove: 149 },
  handling: { fee: 13 },
  smallCart: { fee: 25, below: 99 },
  surge: { byStress: [0, 10, 20, 30], waivedAbove: 499 },
  tips: [20, 30, 50],
  donation: 1,
};

export interface StockInfo {
  variantId: number;
  productId: number;
  name: string;
  unit: string;
  emoji: string;
  price: number;
  mrp: number;
  stock: number;
  maxPerOrder: number;
}

export interface PriceInput {
  lines: CartLine[];
  stock: Map<number, StockInfo>; // variantId → what this store has
  rules: PricingRules;
  stressLevel: number;
  tip?: number;
  donate?: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function priceCart(input: PriceInput): { bill: Bill; outcomes: LineOutcome[]; dropped: number[] } {
  const { rules } = input;
  const outcomes: LineOutcome[] = [];
  const dropped: number[] = [];
  const billLines: BillLine[] = [];

  for (const line of input.lines) {
    if (line.qty <= 0) continue;
    const s = input.stock.get(line.variantId);
    if (!s || s.stock <= 0) {
      outcomes.push({ variantId: line.variantId, status: "unavailable" });
      dropped.push(line.variantId);
      continue;
    }
    const limit = Math.min(s.stock, s.maxPerOrder);
    const qty = Math.min(line.qty, limit);
    outcomes.push(qty < line.qty ? { variantId: line.variantId, status: "capped", grantedQty: qty } : { variantId: line.variantId, status: "ok" });
    billLines.push({
      variantId: s.variantId,
      productId: s.productId,
      name: s.name,
      unit: s.unit,
      emoji: s.emoji,
      qty,
      unitPrice: s.price,
      mrp: s.mrp,
      lineTotal: round2(s.price * qty),
    });
  }

  const itemsTotal = round2(billLines.reduce((a, l) => a + l.lineTotal, 0));
  const mrpTotal = round2(billLines.reduce((a, l) => a + l.mrp * l.qty, 0));
  const empty = billLines.length === 0;

  const deliveryFeeWaived = itemsTotal >= rules.delivery.freeAbove;
  const deliveryFee = empty || deliveryFeeWaived ? 0 : rules.delivery.fee;
  const handlingFee = empty ? 0 : rules.handling.fee;
  const smallCartFee = !empty && itemsTotal < rules.smallCart.below ? rules.smallCart.fee : 0;
  const stress = Math.max(0, Math.min(rules.surge.byStress.length - 1, input.stressLevel));
  const surgeFee = empty || itemsTotal >= rules.surge.waivedAbove ? 0 : rules.surge.byStress[stress];
  const tip = empty ? 0 : Math.max(0, Math.min(3000, Math.round(input.tip ?? 0)));
  const donation = !empty && input.donate ? rules.donation : 0;

  const grandTotal = round2(itemsTotal + deliveryFee + handlingFee + smallCartFee + surgeFee + tip + donation);

  return {
    bill: {
      lines: billLines,
      itemsTotal,
      mrpTotal,
      savings: round2(mrpTotal - itemsTotal),
      deliveryFee,
      deliveryFeeWaived: !empty && deliveryFeeWaived,
      handlingFee,
      smallCartFee,
      surgeFee,
      tip,
      donation,
      grandTotal,
    },
    outcomes,
    dropped,
  };
}

/** ETA = store prep time (+ stress) + travel at ~4 min/km + small buffer. */
export function estimateEta(prepMinutes: number, stressLevel: number, distanceM: number): number {
  return Math.max(8, Math.round(prepMinutes + stressLevel * 2 + (distanceM / 1000) * 4 + 2));
}
