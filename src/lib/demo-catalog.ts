import "server-only";
import { CATALOG, STORES } from "../../scripts/catalog-data";
import type { Category } from "./catalog";
import type { ProductCard, Store } from "./types";

export function demoMode() {
  return process.env.NODE_ENV !== "production" &&
    (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL === "https://your-project-ref.supabase.co");
}

const slug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const demoCategories: Category[] = [];
export const demoCards: ProductCard[] = [];
const tagsByProduct = new Map<number, string>();
let productId = 1000000;

for (const top of CATALOG) {
  const parentId = demoCategories.length + 1000000;
  demoCategories.push({ id: parentId, parent_id: null, name: top.name, slug: slug(top.name), emoji: top.emoji, sort: demoCategories.length });
  for (const [sort, sub] of top.subs.entries()) {
    const categoryId = demoCategories.length + 1000000;
    demoCategories.push({ id: categoryId, parent_id: parentId, name: sub.name, slug: slug(sub.name), emoji: sub.emoji, sort });
    for (const line of sub.items) {
      const [name, brand, packs, tags] = line.split("|").map((part) => part.trim());
      tagsByProduct.set(++productId, tags ?? "");
      for (const pack of packs.split(",")) {
        const [unit, amount] = pack.split(":").map((part) => part.trim());
        const price = Number(amount);
        demoCards.push({ productId, variantId: demoCards.length + 1000000, categoryId, name, brand, unit, emoji: sub.emoji, price, mrp: price, stock: 20, maxPerOrder: 6 });
      }
    }
  }
}

export function demoSearch(query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return demoCards.filter((card) => {
    const text = `${card.name} ${card.brand} ${tagsByProduct.get(card.productId)}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

const radians = (degrees: number) => degrees * Math.PI / 180;

export const demoStoreDetails = STORES.map((store, index) => ({
  id: index + 1000000,
  name: store.name,
  type: store.type,
  prep_minutes: store.prep,
  stress_level: store.stress,
  is_disrupted: false,
}));

export function demoStores(lat: number, lng: number): Store[] {
  return STORES.flatMap((store, index) => {
    const distance = Math.sin(radians(store.lat - lat) / 2) ** 2 +
      Math.cos(radians(lat)) * Math.cos(radians(store.lat)) * Math.sin(radians(store.lng - lng) / 2) ** 2;
    const distance_m = 12742000 * Math.asin(Math.sqrt(Math.min(distance, 1)));
    if (distance_m > store.radiusM) return [];
    return [{ ...demoStoreDetails[index], distance_m }];
  }).sort((a, b) => Number(a.type !== "express") - Number(b.type !== "express") || a.distance_m - b.distance_m);
}
