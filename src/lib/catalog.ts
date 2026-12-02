import "server-only";
import { cookies } from "next/headers";
import { LOCATION_COOKIE } from "./config";
import { demoCards, demoCategories, demoMode, demoSearch, demoStoreDetails, demoStores } from "./demo-catalog";
import { DEFAULT_RULES, estimateEta, priceCart, type StockInfo } from "./pricing";
import { supabaseServer } from "./supabase/server";
import type { CartLine, DeliveryLocation, PricedCart, PricingRules, ProductCard, Store } from "./types";


export function locationCookieName() {
  return demoMode() ? `${LOCATION_COOKIE}_demo` : LOCATION_COOKIE;
}

export async function getLocation(): Promise<DeliveryLocation | null> {
  const raw = (await cookies()).get(locationCookieName())?.value;
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as DeliveryLocation;
  } catch {
    return null;
  }
}

export async function resolveLocation(lat: number, lng: number) {
  const stores = demoMode() ? demoStores(lat, lng) : await resolveDatabaseStores(lat, lng);
  const express = stores.find((s) => s.type === "express" && !s.is_disrupted) ?? null;
  return {
    serviceable: !!express,
    stores,
    store: express,
    etaMinutes: express ? estimateEta(express.prep_minutes, express.stress_level, express.distance_m) : null,
  };
}

async function resolveDatabaseStores(lat: number, lng: number) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("resolve_stores", { p_lat: lat, p_lng: lng });
  if (error) throw error;
  return (data ?? []) as Store[];
}

export async function getStore(storeId: number) {
  if (demoMode()) {
    return demoStoreDetails.find((store) => store.id === storeId) ?? null;
  }
  const sb = await supabaseServer();
  const { data } = await sb.from("stores").select("id,name,type,prep_minutes,stress_level,is_disrupted").eq("id", storeId).single();
  return data;
}

export async function getRules(): Promise<PricingRules> {
  if (demoMode()) return DEFAULT_RULES;
  const sb = await supabaseServer();
  const { data } = await sb.from("pricing_rules").select("rules").eq("id", 1).maybeSingle();
  return (data?.rules as PricingRules) ?? DEFAULT_RULES;
}


export interface Category {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  emoji: string;
  sort: number;
}

export async function getCategories(): Promise<{ top: Category[]; children: Map<number, Category[]> }> {
  const all = demoMode() ? demoCategories : await databaseCategories();
  const children = new Map<number, Category[]>();
  for (const c of all) {
    if (c.parent_id) children.set(c.parent_id, [...(children.get(c.parent_id) ?? []), c]);
  }
  return { top: all.filter((c) => !c.parent_id), children };
}

async function databaseCategories() {
  const sb = await supabaseServer();
  const { data } = await sb.from("categories").select("*").order("sort");
  return (data ?? []) as Category[];
}


interface InvRow {
  price: number;
  stock: number;
  max_per_order: number;
  variant_id: number;
  variants: {
    id: number;
    unit_label: string;
    mrp: number;
    product_id: number;
    products: { id: number; name: string; brand: string; emoji: string; category_id: number };
  };
}

const INV_SELECT =
  "price,stock,max_per_order,variant_id,variants!inner(id,unit_label,mrp,product_id,products!inner(id,name,brand,emoji,category_id))";

function toCard(r: InvRow): ProductCard {
  const v = r.variants;
  return {
    productId: v.product_id,
    variantId: v.id,
    name: v.products.name,
    brand: v.products.brand,
    unit: v.unit_label,
    emoji: v.products.emoji,
    price: Number(r.price),
    mrp: Number(v.mrp),
    stock: r.stock,
    maxPerOrder: r.max_per_order,
    categoryId: v.products.category_id,
  };
}

/** One card per product: the cheapest in-stock variant (falls back to an out-of-stock one). */
function onePerProduct(cards: ProductCard[]): ProductCard[] {
  const best = new Map<number, ProductCard>();
  for (const c of cards) {
    const cur = best.get(c.productId);
    const better = !cur || (c.stock > 0 && cur.stock <= 0) || (c.stock > 0 === cur.stock > 0 && c.price < cur.price);
    if (better) best.set(c.productId, c);
  }
  return [...best.values()];
}

/** Priced cards for given products at one store, in the order of `productIds`. */
export async function cardsForProducts(storeId: number, productIds: number[]): Promise<ProductCard[]> {
  return onePerProduct(await inventoryCardsForProducts(storeId, productIds));
}

async function inventoryCardsForProducts(storeId: number, productIds: number[]): Promise<ProductCard[]> {
  if (productIds.length === 0) return [];
  const order = new Map(productIds.map((id, i) => [id, i]));
  if (demoMode()) {
    return demoCards.filter((card) => order.has(card.productId)).sort((a, b) => order.get(a.productId)! - order.get(b.productId)!);
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.from("inventory").select(INV_SELECT).eq("store_id", storeId).in("variants.product_id", productIds);
  if (error) throw error;
  return ((data ?? []) as unknown as InvRow[]).map(toCard).sort((a, b) => (order.get(a.productId) ?? 0) - (order.get(b.productId) ?? 0));
}

export async function categoryProducts(storeId: number, categoryId: number): Promise<ProductCard[]> {
  if (demoMode()) return onePerProduct(demoCards.filter((card) => card.categoryId === categoryId)).sort((a, b) => a.name.localeCompare(b.name));
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("inventory")
    .select(INV_SELECT)
    .eq("store_id", storeId)
    .eq("variants.products.category_id", categoryId);
  if (error) throw error;
  return onePerProduct(((data ?? []) as unknown as InvRow[]).map(toCard)).sort(
    (a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.name.localeCompare(b.name),
  );
}

export async function railProducts(storeId: number, categoryIds: number[], limit = 12): Promise<ProductCard[]> {
  if (demoMode()) return onePerProduct(demoCards.filter((card) => categoryIds.includes(card.categoryId))).slice(0, limit);
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("inventory")
    .select(INV_SELECT)
    .eq("store_id", storeId)
    .gt("stock", 0)
    .in("variants.products.category_id", categoryIds)
    .limit(limit * 3);
  if (error) throw error;
  return onePerProduct(((data ?? []) as unknown as InvRow[]).map(toCard)).slice(0, limit);
}

export async function getProduct(storeId: number | null, productId: number) {
  if (demoMode()) {
    const cards = demoCards.filter((card) => card.productId === productId).sort((a, b) => a.price - b.price);
    const first = cards[0];
    if (!first) return null;
    const product = { id: productId, name: first.name, brand: first.brand, emoji: first.emoji, category_id: first.categoryId, description: "", attributes: {} };
    return { product, variants: storeId ? cards : [], category: demoCategories.find((category) => category.id === first.categoryId) };
  }
  const sb = await supabaseServer();
  const { data: product } = await sb
    .from("products")
    .select("id,name,brand,description,attributes,emoji,category_id,tags,variants(id,unit_label,mrp)")
    .eq("id", productId)
    .maybeSingle();
  if (!product) return null;
  let variants: ProductCard[] = [];
  if (storeId) {
    const { data } = await sb.from("inventory").select(INV_SELECT).eq("store_id", storeId).eq("variants.product_id", productId);
    variants = ((data ?? []) as unknown as InvRow[]).map(toCard).sort((a, b) => a.price - b.price);
  }
  const { data: cat } = await sb.from("categories").select("id,name,slug,parent_id").eq("id", product.category_id).single();
  return { product, variants, category: cat };
}

export async function similarProducts(storeId: number, categoryId: number, excludeId: number, limit = 8) {
  const cards = await categoryProducts(storeId, categoryId);
  return cards.filter((c) => c.productId !== excludeId && c.stock > 0).slice(0, limit);
}

export async function keywordSearch(storeId: number, q: string, offset = 0, limit = 24, { allVariants = false } = {}) {
  if (demoMode()) {
    const matches = demoSearch(q);
    const products = onePerProduct(matches);
    const page = products.slice(offset, offset + limit);
    const ids = new Set(page.map((card) => card.productId));
    return { cards: allVariants ? matches.filter((card) => ids.has(card.productId)) : page, nextOffset: products.length > offset + limit ? offset + limit : null };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("search_products", { p_store: storeId, p_query: q, p_limit: limit, p_offset: offset });
  if (error) throw error;
  const ids = ((data ?? []) as { product_id: number }[]).map((r) => r.product_id);
  const cards = await inventoryCardsForProducts(storeId, ids);
  return { cards: allVariants ? cards : onePerProduct(cards), nextOffset: ids.length === limit ? offset + limit : null };
}

export async function suggest(q: string) {
  if (demoMode()) return [...new Set(demoSearch(q).map((card) => card.name))].slice(0, 6);
  const sb = await supabaseServer();
  const { data } = await sb.rpc("suggest_products", { p_query: q, p_limit: 6 });
  return ((data ?? []) as { name: string }[]).map((r) => r.name);
}


export async function stockFor(storeId: number, variantIds: number[]): Promise<Map<number, StockInfo>> {
  const map = new Map<number, StockInfo>();
  if (variantIds.length === 0) return map;
  if (demoMode()) return new Map(demoCards.filter((card) => variantIds.includes(card.variantId)).map((card) => [card.variantId, card]));
  const sb = await supabaseServer();
  const { data, error } = await sb.from("inventory").select(INV_SELECT).eq("store_id", storeId).in("variant_id", variantIds);
  if (error) throw error;
  for (const r of (data ?? []) as unknown as InvRow[]) {
    const c = toCard(r);
    map.set(c.variantId, {
      variantId: c.variantId,
      productId: c.productId,
      name: c.name,
      unit: c.unit,
      emoji: c.emoji,
      price: c.price,
      mrp: c.mrp,
      stock: c.stock,
      maxPerOrder: c.maxPerOrder,
    });
  }
  return map;
}

export async function priceCartAt(
  storeId: number,
  lines: CartLine[],
  opts: { tip?: number; donate?: boolean } = {},
): Promise<PricedCart> {
  const [store, rules, stock] = await Promise.all([
    getStore(storeId),
    getRules(),
    stockFor(
      storeId,
      lines.map((l) => l.variantId),
    ),
  ]);
  const { bill, outcomes, dropped } = priceCart({
    lines,
    stock,
    rules,
    stressLevel: store?.stress_level ?? 0,
    tip: opts.tip,
    donate: opts.donate,
  });
  return { storeId, bill, outcomes, dropped };
}
