import "server-only";
import { cardsForProducts, keywordSearch, similarProducts } from "../catalog";
import { demoCards, demoMode } from "../demo-catalog";
import { embed, toPgVector } from "../embeddings";
import { supabaseServer } from "../supabase/server";
import type { ProductCard } from "../types";
import { aiEnabled } from "./model";
import { parseShoppingQuery, pickSubstitutes } from "./chains";

export async function hybridSearch(storeId: number, term: string, limit = 12): Promise<ProductCard[]> {
  if (demoMode()) return (await keywordSearch(storeId, term, 0, limit)).cards;
  const sb = await supabaseServer();
  const kwP = sb.rpc("search_products", { p_store: storeId, p_query: term, p_limit: limit * 2, p_offset: 0 });
  let vecIds: number[] = [];
  try {
    const [v] = await embed([term]);
    const { data } = await sb.rpc("match_products", { p_store: storeId, p_embedding: toPgVector(v), p_limit: limit * 2 });
    vecIds = ((data ?? []) as { product_id: number; similarity: number }[]).filter((r) => r.similarity > 0.3).map((r) => r.product_id);
  } catch (e) {
    console.warn("embedding search unavailable:", (e as Error).message);
  }
  const kwIds = (((await kwP).data ?? []) as { product_id: number }[]).map((r) => r.product_id);

  const score = new Map<number, number>();
  const add = (ids: number[], weight: number) => ids.forEach((id, rank) => score.set(id, (score.get(id) ?? 0) + weight / (60 + rank)));
  add(kwIds, 1.2); // exact keyword hits count a bit more
  add(vecIds, 1);
  const ids = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, limit);
  return cardsForProducts(storeId, ids);
}

export interface AiSearchResult {
  mode: "keyword" | "ai";
  answer: string | null;
  groups: { term: string; products: ProductCard[] }[];
}

export async function aiSearch(storeId: number, query: string): Promise<AiSearchResult> {
  const words = query.trim().split(/\s+/).length;
  if (!aiEnabled() || words <= 2) {
    const { cards } = await keywordSearch(storeId, query);
    const products = cards.length ? cards : await hybridSearch(storeId, query, 24);
    return { mode: "keyword", answer: null, groups: [{ term: query, products }] };
  }
  try {
    const parsed = await parseShoppingQuery(query);
    if (parsed.is_simple || parsed.search_terms.length === 0) {
      return { mode: "keyword", answer: null, groups: [{ term: query, products: await hybridSearch(storeId, query, 24) }] };
    }
    const groups = await Promise.all(
      parsed.search_terms.slice(0, 8).map(async (term) => {
        let products = await hybridSearch(storeId, term, 6);
        if (parsed.max_price != null) products = products.filter((p) => p.price <= parsed.max_price!);
        return { term, products: products.filter((p) => p.stock > 0).slice(0, 6) };
      }),
    );
    return { mode: "ai", answer: parsed.answer, groups: groups.filter((g) => g.products.length > 0) };
  } catch (e) {
    console.error("AI search failed, falling back to keyword search:", e);
    return { mode: "keyword", answer: null, groups: [{ term: query, products: await hybridSearch(storeId, query, 24) }] };
  }
}

export async function findSubstitutes(storeId: number, variantId: number) {
  if (demoMode()) {
    const card = demoCards.find((item) => item.variantId === variantId);
    if (!card) return [];
    return (await similarProducts(storeId, card.categoryId, card.productId, 3)).map((item) => ({ card: item, reason: "Similar item" }));
  }
  const sb = await supabaseServer();
  const { data: v } = await sb.from("variants").select("id,unit_label,products(id,name,brand,category_id)").eq("id", variantId).single();
  if (!v) return [];
  const p = v.products as unknown as { id: number; name: string; brand: string; category_id: number };
  const candidates = (await hybridSearch(storeId, p.name, 12)).filter((c) => c.productId !== p.id && c.stock > 0);
  if (candidates.length === 0) return [];
  if (!aiEnabled()) return candidates.slice(0, 3).map((c) => ({ card: c, reason: c.categoryId === p.category_id ? "Similar item" : "You may like" }));
  try {
    const picks = await pickSubstitutes(`${p.name} (${p.brand}, ${v.unit_label})`, candidates);
    const byId = new Map(candidates.map((c) => [c.variantId, c]));
    return picks.map((pk) => ({ card: byId.get(pk.variant_id)!, reason: pk.reason }));
  } catch {
    return candidates.slice(0, 3).map((c) => ({ card: c, reason: "Similar item" }));
  }
}

