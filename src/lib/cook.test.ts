import { describe, expect, it } from "vitest";
import { buildChecklist, findServingCount, parsePackSize, type CookIngredient } from "./cook";
import type { ProductCard } from "./types";

const smallPack: ProductCard = {
  productId: 1, variantId: 10, name: "Basmati Rice", brand: "Royal Grain", unit: "500 g",
  emoji: "🍚", price: 85, mrp: 85, stock: 5, maxPerOrder: 2, categoryId: 1,
};
const largePack = { ...smallPack, variantId: 11, unit: "1 kg", price: 160, mrp: 160, stock: 1 };
const rice: CookIngredient = {
  name: "Basmati rice", amount: 300, unit: "g",
  candidates: [{ card: smallPack, packAmount: 500 }, { card: largePack, packAmount: 1000 }],
};

describe("cooking checklist", () => {
  it("reads serving counts without treating cooking times as servings", () => {
    expect(findServingCount("I want to make chicken biriyani for 4 people")).toBe(4);
    expect(findServingCount("poha for twenty-one")).toBe(21);
    expect(findServingCount("Egg biryani serves 6")).toBe(6);
    expect(findServingCount("poha that cooks for 10 minutes")).toBeNull();
  });

  it("reads weight, volume and multipacks from catalog labels", () => {
    expect(parsePackSize("1 kg")).toEqual({ amount: 1000, unit: "g" });
    expect(parsePackSize("3 x 250 ml")).toEqual({ amount: 750, unit: "ml" });
    expect(parsePackSize("6 pcs")).toEqual({ amount: 6, unit: "pcs" });
    expect(parsePackSize("1 bunch")).toBeNull();
  });

  it("switches pack sizes as the servings or remaining stock change", () => {
    const checklist = (servings: number, cart: { variantId: number; qty: number }[] = []) => buildChecklist([rice], 4, servings, cart, new Set())[0];
    expect(checklist(4)).toMatchObject({ need: "300 g", match: { card: smallPack, qty: 1, cost: 85 } });
    expect(checklist(8)).toMatchObject({ need: "600 g", match: { card: largePack, qty: 1, cost: 160 } });
    expect(checklist(8, [{ variantId: 11, qty: 1 }])).toMatchObject({ match: { card: smallPack, qty: 2, cost: 170 } });
    expect(checklist(8, [{ variantId: 11, qty: 1 }, { variantId: 10, qty: 1 }])).toMatchObject({ match: undefined, selected: false });
  });

  it("keeps unticked and unavailable ingredients out of the selection", () => {
    const paste: CookIngredient = { name: "Ginger-garlic paste", amount: 30, unit: "g", candidates: [] };
    const [unticked, unavailable] = buildChecklist([rice, paste], 4, 8, [], new Set([0]));
    expect(unticked).toMatchObject({ need: "600 g", selected: false });
    expect(unavailable).toMatchObject({ need: "60 g", match: undefined, selected: false });
  });
});
