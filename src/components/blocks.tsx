"use client";
import Link from "next/link";
import type { Block } from "@/lib/blocks";
import { ProductGrid, ProductRail } from "./product";
import { useApp } from "./providers";

const tones = {
  green: "from-brand-700 to-brand",
  yellow: "from-amber-500 to-amber-400",
  blue: "from-sky-700 to-sky-500",
} as const;

export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-8">
      {blocks.map((b) => {
        switch (b.type) {
          case "hero_banner":
            return (
              <section key={b.id} className={`rounded-2xl bg-gradient-to-r ${tones[b.data.tone]} p-6 text-white sm:p-10`}>
                <h1 className="text-2xl font-bold sm:text-4xl">{b.data.title}</h1>
                <p className="mt-2 max-w-xl text-white/90">{b.data.subtitle}</p>
                {b.data.cta && (
                  <Link href={b.data.cta.href} className="mt-5 inline-block rounded-lg bg-white px-4 py-2 font-semibold text-zinc-900">
                    {b.data.cta.label}
                  </Link>
                )}
              </section>
            );
          case "ai_promo":
            return <AiPromo key={b.id} title={b.data.title} examples={b.data.examples} />;
          case "category_grid":
            return (
              <section key={b.id}>
                <h2 className="mb-3 text-lg font-bold">{b.data.title}</h2>
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10">
                  {b.data.items.map((c) => (
                    <Link key={c.href} href={c.href} className="flex flex-col items-center gap-1 rounded-xl bg-brand-50 p-2 text-center hover:bg-brand-100">
                      <span className="text-3xl">{c.emoji}</span>
                      <span className="text-[11px] font-medium leading-tight text-zinc-700">{c.name}</span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          case "product_rail":
            return (
              <section key={b.id}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold">{b.data.title}</h2>
                  {b.data.seeAllHref && (
                    <Link href={b.data.seeAllHref} className="text-sm font-semibold text-brand-700">
                      see all
                    </Link>
                  )}
                </div>
                <ProductRail products={b.data.products} />
              </section>
            );
          case "product_grid":
            return (
              <section key={b.id}>
                {b.data.title && <h2 className="mb-3 text-lg font-bold">{b.data.title}</h2>}
                <ProductGrid products={b.data.products} />
              </section>
            );
          case "notice":
            return (
              <p key={b.id} className={`rounded-lg p-3 text-sm ${b.data.tone === "warning" ? "bg-amber-50 text-amber-900" : "bg-sky-50 text-sky-900"}`}>
                {b.data.text}
              </p>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

function AiPromo({ title, examples }: { title: string; examples: string[] }) {
  const { openPanel } = useApp();
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">✨ Tezly Assistant</p>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-sm text-zinc-600">Try: {examples.map((e) => `“${e}”`).join(" · ")}</p>
      </div>
      <button onClick={() => openPanel("chat")} className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-700">
        Ask the assistant
      </button>
    </section>
  );
}
