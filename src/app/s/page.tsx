"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LocationGate } from "@/components/location-gate";
import { ProductGrid } from "@/components/product";
import { useApp } from "@/components/providers";
import type { ProductCard } from "@/lib/types";

interface Result {
  mode: "keyword" | "ai";
  answer: string | null;
  groups: { term: string; products: ProductCard[] }[];
}

export default function SearchPage() {
  return (
    <Suspense>
      <Search />
    </Suspense>
  );
}

function Search() {
  const q = useSearchParams().get("q") ?? "";
  const { location, aiEnabled } = useApp();
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!q || !location?.storeId) return;
    setLoading(true);
    setError(null);
    // Also serves plain keyword search: short queries and AI-off skip the LLM.
    fetch("/api/ai/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q }) })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setResult(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [q, location?.storeId]);

  if (!location?.storeId) return <LocationGate />;
  if (!q) return <p className="py-10 text-center text-zinc-500">Type in the search box to find products{aiEnabled ? ", or describe what you need." : "."}</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Results for “{q}”</h1>
      {loading && <p className="text-zinc-500">{q.split(/\s+/).length > 2 && aiEnabled ? "✨ Understanding your request…" : "Searching…"}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {result?.answer && <p className="rounded-xl bg-violet-50 p-4 text-sm text-violet-900">✨ {result.answer}</p>}
      {result &&
        (result.groups.every((g) => g.products.length === 0) ? (
          <p className="py-10 text-center text-zinc-500">No products found. Try a different word.</p>
        ) : (
          result.groups.map((g) => (
            <section key={g.term}>
              {result.mode === "ai" && <h2 className="mb-2 font-semibold capitalize">{g.term}</h2>}
              <ProductGrid products={g.products} />
            </section>
          ))
        ))}
    </div>
  );
}
