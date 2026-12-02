"use client";

import { useRef, useState } from "react";
import { buildChecklist, findServingCount, MAX_SERVINGS, type CookResult } from "@/lib/cook";
import type { PricedCart } from "@/lib/types";
import { rupees, useApp, useCart } from "./providers";
import { Sheet } from "./sheet";

const actionClass = "rounded-lg bg-brand-700 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700/90 disabled:opacity-50";

export function CookAssistant() {
  const { panel, openPanel, location } = useApp();
  const cart = useCart();
  const [query, setQuery] = useState("");
  const [servings, setServings] = useState(4);
  const [result, setResult] = useState<CookResult | null>(null);
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [receipt, setReceipt] = useState<{ packs: number; total: number } | null>(null);
  const searchRequest = useRef<AbortController | null>(null);
  const addLock = useRef(false);

  const recipe = result?.kind === "recipe" && result.storeId === location?.storeId ? result : null;
  const rows = recipe ? buildChecklist(recipe.ingredients, recipe.baseServings, servings, cart.items, excluded) : [];
  const selected = rows.flatMap((row) => row.selected && row.match ? [row.match] : []);
  const total = Math.round(selected.reduce((sum, match) => sum + match.cost, 0) * 100) / 100;

  function updateQuery(next: string) {
    setQuery(next);
    const count = findServingCount(next);
    if (count != null) setServings(count);
    searchRequest.current?.abort();
    searchRequest.current = null;
    setSearching(false);
    setResult(null);
    setExcluded(new Set());
    setReceipt(null);
    setError(null);
  }

  async function findIngredients(dish: string) {
    if (!dish.trim() || adding || searchRequest.current) return;
    const request = new AbortController();
    searchRequest.current = request;
    addLock.current = false;
    setSearching(true);
    setResult(null);
    setReceipt(null);
    setError(null);
    setNeedsRefresh(false);
    try {
      const response = await fetch("/api/cook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: dish }),
        signal: request.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Could not find ingredients. Try again.");
      }
      const data: CookResult = await response.json();
      if (!request.signal.aborted) setResult(data);
    } catch (error) {
      if (!request.signal.aborted) setError(error instanceof Error ? error.message : "Could not find ingredients. Try again.");
    } finally {
      if (searchRequest.current === request) {
        searchRequest.current = null;
        setSearching(false);
      }
    }
  }

  async function addSelected() {
    if (!recipe || !selected.length || needsRefresh || addLock.current) return;
    addLock.current = true;
    setAdding(true);
    setError(null);
    let added = false;
    try {
      const byVariant = new Map<number, { card: (typeof selected)[number]["card"]; qty: number; previousQty: number }>();
      for (const { card, qty } of selected) {
        const line = byVariant.get(card.variantId);
        if (line) line.qty += qty;
        else byVariant.set(card.variantId, { card, qty, previousQty: cart.qtyOf(card.variantId) });
      }
      const additions = [...byVariant.values()];
      const lines = additions.map(({ card, qty, previousQty }) => ({ variantId: card.variantId, qty: previousQty + qty }));
      const response = await fetch("/api/cart/price", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }),
      });
      if (!response.ok) throw new Error("Could not check current prices and stock. Try again.");
      const quote: PricedCart = await response.json();
      const priced = new Map(quote.bill.lines.map((line) => [line.variantId, line]));
      if (quote.storeId !== recipe.storeId || additions.some(({ card, qty, previousQty }) => {
        const line = priced.get(card.variantId);
        return line?.qty !== previousQty + qty || line.unitPrice !== card.price;
      })) {
        setNeedsRefresh(true);
        setError("Store stock or prices changed. Find ingredients again to refresh the checklist.");
        return;
      }
      added = cart.addItems(additions);
      if (!added) {
        setError("Your cart changed. Review the checklist and try again.");
        return;
      }
      setReceipt({ packs: additions.reduce((sum, line) => sum + line.qty, 0), total });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add ingredients. Try again.");
    } finally {
      if (!added) addLock.current = false;
      setAdding(false);
    }
  }

  return (
    <Sheet
      open={panel === "cook"}
      title="Cook with AI"
      onClose={() => openPanel(null)}
      footer={receipt ? (
        <button type="button" onClick={() => openPanel("cart")} className={`${actionClass} w-full`}>View cart</button>
      ) : recipe ? (
        <button type="button" onClick={addSelected} disabled={!selected.length || adding || needsRefresh} className={`${actionClass} flex w-full items-center justify-between gap-2 text-left`}>
          <span>{adding ? "Adding ingredients…" : "Add selected items to cart"}</span>
          <span>{rupees(total)}</span>
        </button>
      ) : null}
    >
      <div className="space-y-4 p-4">
        <form onSubmit={(event) => { event.preventDefault(); void findIngredients(query); }} className="rounded-xl border border-zinc-200 bg-white p-4">
          <fieldset disabled={adding} className="space-y-3">
            <label htmlFor="cook-query" className="block text-sm font-semibold">What do you want to cook?</label>
            <input
              id="cook-query"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              maxLength={240}
              placeholder="e.g. Chicken biriyani for 4"
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-3 text-base focus-visible:outline-brand-700"
            />
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Servings
                <select value={servings} onChange={(event) => setServings(Number(event.target.value))} className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base font-normal">
                  {Array.from({ length: MAX_SERVINGS }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
              <button type="submit" disabled={searching || !query.trim()} className={`${actionClass} flex-1`}>
                {searching ? "Finding ingredients…" : "Find ingredients"}
              </button>
            </div>
          </fieldset>
        </form>

        {searching && <p role="status" className="px-1 text-sm text-zinc-600">Finding ingredients and checking store stock…</p>}
        {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{error}</p>}
        {!location?.storeId && (
          <button type="button" onClick={() => openPanel("location")} className="text-sm font-semibold text-brand-700 underline underline-offset-2">
            Choose delivery location
          </button>
        )}

        {result && result.kind !== "recipe" && (
          <section className="rounded-xl border border-zinc-200 bg-white p-4">
            <h3 className="font-semibold">{result.kind === "clarify" ? "Which biryani would you like?" : "Try one of these recipes"}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {result.choices.map((choice) => (
                <button key={choice} type="button" onClick={() => { updateQuery(choice); void findIngredients(choice); }} className="rounded-lg border border-brand/30 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100">
                  {choice}
                </button>
              ))}
            </div>
          </section>
        )}

        {receipt ? (
          <p role="status" className="rounded-xl bg-brand-50 p-4 font-semibold text-brand-700">
            Added {receipt.packs} {receipt.packs === 1 ? "pack" : "packs"} to your cart · {rupees(receipt.total)}
          </p>
        ) : recipe && (
          <section className="rounded-xl border border-zinc-200 bg-white px-4">
            <div className="border-b border-zinc-100 py-3">
              <h3 className="font-bold">{recipe.dish} · {servings} {servings === 1 ? "serving" : "servings"}</h3>
              <p className="mt-1 text-sm text-zinc-600">Untick ingredients you already have.</p>
            </div>
            <ul className="divide-y divide-zinc-100">
              {rows.map(({ name, need, selected: checked, match }, index) => (
                <li key={index}>
                  <label className="flex items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!match || adding}
                      aria-label={name}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setExcluded((current) => {
                          const next = new Set(current);
                          if (checked) next.delete(index);
                          else next.add(index);
                          return next;
                        });
                      }}
                      className="mt-1 size-5 shrink-0 accent-brand-700"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{name}</span>
                      {match && <span className="block text-sm text-zinc-700">{match.card.name}</span>}
                      <span className="block text-xs text-zinc-600">Recipe needs {need}{match && ` · Buy ${match.qty} × ${match.card.unit}`}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-medium ${match ? "text-zinc-900" : "text-amber-800"}`}>{match ? rupees(match.cost) : "Unavailable"}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
