import type { CartLine, ProductCard } from "./types";

export const MAX_SERVINGS = 30;
export const BIRYANI_CHOICES = ["Chicken biryani", "Egg biryani", "Veg biryani"] as const;
export const RECIPE_CHOICES = [...BIRYANI_CHOICES, "Poha"] as const;
export const COOK_UNITS = ["g", "ml", "pcs"] as const;

export type CookUnit = (typeof COOK_UNITS)[number];

export interface IngredientAmount {
  amount: number;
  unit: CookUnit;
}

export interface CookIngredient extends IngredientAmount {
  name: string;
  candidates: { card: ProductCard; packAmount: number }[];
}

export type CookResult =
  | { kind: "clarify" | "unsupported"; choices: readonly string[] }
  | { kind: "recipe"; storeId: number; dish: string; baseServings: number; ingredients: CookIngredient[] };

const numberWords = [
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
  "twenty", ...["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].map((word) => `twenty ${word}`), "thirty",
];
const numberPattern = `(?:\\d+|${[...numberWords].reverse().join("|")})`;
const servingPattern = new RegExp(
  `\\b(${numberPattern})\\s+(?:people|ppl|persons?|servings?|adults?|guests?)\\b|\\b(?:for|serves)\\s+(${numberPattern})(?=\\s*(?:$|[,.!?](?!\\d))|\\s+with\\b)`,
);

export function findServingCount(query: string) {
  const match = servingPattern.exec(query.toLowerCase().replace(/\btwenty-/g, "twenty "));
  const token = match?.[1] ?? match?.[2];
  if (!token) return null;
  const count = /^\d+$/.test(token) ? Number(token) : numberWords.indexOf(token) + 1;
  return Math.max(1, Math.min(MAX_SERVINGS, count));
}

export function formatIngredientAmount({ amount, unit }: IngredientAmount) {
  if (unit === "g" && amount >= 1000) return `${amount / 1000} kg`;
  if (unit === "ml" && amount >= 1000) return `${amount / 1000} l`;
  return `${amount} ${unit === "pcs" && amount === 1 ? "pc" : unit}`;
}

export function parsePackSize(label: string): IngredientAmount | null {
  const match = /^(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pcs?|pieces?|eggs?|count)$/i.exec(label.trim());
  if (!match) return null;
  const [, multiplier, size, labelUnit] = match;
  const unit = labelUnit.toLowerCase();
  const amount = Number(multiplier ?? 1) * Number(size) * (unit === "kg" || unit === "l" ? 1000 : 1);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, unit: unit === "kg" || unit === "g" ? "g" : unit === "l" || unit === "ml" ? "ml" : "pcs" };
}

export function buildChecklist(ingredients: CookIngredient[], baseServings: number, servings: number, cart: CartLine[], excluded: ReadonlySet<number>) {
  const quantities = new Map(cart.map(({ variantId, qty }) => [variantId, qty]));
  return ingredients.map((ingredient, index) => {
    const scaled = ingredient.amount * servings / baseServings;
    const amount = ingredient.unit === "pcs" ? Math.ceil(scaled) : Math.max(0.01, Math.round(scaled * 100) / 100);
    const options = ingredient.candidates.flatMap(({ card, packAmount }) => {
      const qty = Math.ceil(amount / packAmount);
      const remaining = Math.min(card.stock, card.maxPerOrder, 50) - (quantities.get(card.variantId) ?? 0);
      return qty <= remaining ? [{ card, qty, cost: Math.round(card.price * qty * 100) / 100, excess: qty * packAmount - amount }] : [];
    });
    const match = options.sort((a, b) => a.cost - b.cost || a.excess - b.excess || a.qty - b.qty || a.card.variantId - b.card.variantId)[0];
    const selected = !!match && !excluded.has(index);
    if (selected) quantities.set(match.card.variantId, (quantities.get(match.card.variantId) ?? 0) + match.qty);
    return { name: ingredient.name, need: formatIngredientAmount({ amount, unit: ingredient.unit }), match, selected };
  });
}
