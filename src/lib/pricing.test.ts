import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, estimateEta, priceCart, type StockInfo } from "./pricing";

const item = (variantId: number, price: number, stock = 10, mrp = price + 3): StockInfo => ({
  variantId, productId: variantId, name: `Item ${variantId}`, unit: "1 pc", emoji: "🛒", price, mrp, stock, maxPerOrder: 6,
});
const stock = (...items: StockInfo[]) => new Map(items.map((i) => [i.variantId, i]));

describe("priceCart", () => {
  it("matches the fees seen on Blinkit for a ₹59 cart (₹132 total)", () => {
    const { bill } = priceCart({ lines: [{ variantId: 1, qty: 1 }], stock: stock(item(1, 59, 10, 62)), rules: DEFAULT_RULES, stressLevel: 0 });
    expect(bill.itemsTotal).toBe(59);
    expect(bill.deliveryFee).toBe(35);
    expect(bill.handlingFee).toBe(13);
    expect(bill.smallCartFee).toBe(25);
    expect(bill.grandTotal).toBe(132);
    expect(bill.savings).toBe(3);
  });

  it("waives delivery at ₹149 and small-cart fee at ₹99", () => {
    const { bill } = priceCart({ lines: [{ variantId: 1, qty: 1 }], stock: stock(item(1, 234)), rules: DEFAULT_RULES, stressLevel: 0 });
    expect(bill.deliveryFee).toBe(0);
    expect(bill.deliveryFeeWaived).toBe(true);
    expect(bill.smallCartFee).toBe(0);
    expect(bill.grandTotal).toBe(247);
  });

  it("adds graded surge below ₹499 and waives it above", () => {
    const small = priceCart({ lines: [{ variantId: 1, qty: 1 }], stock: stock(item(1, 200)), rules: DEFAULT_RULES, stressLevel: 3 });
    expect(small.bill.surgeFee).toBe(30);
    const big = priceCart({ lines: [{ variantId: 1, qty: 3 }], stock: stock(item(1, 200)), rules: DEFAULT_RULES, stressLevel: 3 });
    expect(big.bill.surgeFee).toBe(0);
  });

  it("drops unavailable items and caps quantity to stock / per-order limit", () => {
    const res = priceCart({
      lines: [{ variantId: 1, qty: 9 }, { variantId: 2, qty: 1 }, { variantId: 3, qty: 1 }],
      stock: stock(item(1, 10, 20), item(2, 10, 0)),
      rules: DEFAULT_RULES,
      stressLevel: 0,
    });
    expect(res.bill.lines).toHaveLength(1);
    expect(res.bill.lines[0].qty).toBe(6);
    expect(res.dropped.sort()).toEqual([2, 3]);
    expect(res.outcomes).toContainEqual({ variantId: 1, status: "capped", grantedQty: 6 });
  });

  it("charges nothing for an empty cart", () => {
    const { bill } = priceCart({ lines: [], stock: new Map(), rules: DEFAULT_RULES, stressLevel: 3, tip: 20, donate: true });
    expect(bill.grandTotal).toBe(0);
  });

  it("adds tip and donation", () => {
    const { bill } = priceCart({ lines: [{ variantId: 1, qty: 1 }], stock: stock(item(1, 300)), rules: DEFAULT_RULES, stressLevel: 0, tip: 30, donate: true });
    expect(bill.grandTotal).toBe(300 + 13 + 30 + 1);
  });
});

describe("estimateEta", () => {
  it("never promises less than 8 minutes", () => expect(estimateEta(1, 0, 0)).toBe(8));
  it("grows with distance and stress", () => expect(estimateEta(4, 2, 3000)).toBe(4 + 4 + 12 + 2));
});
