import "server-only";
import { aiEnabled } from "./ai/model";
import type { Block, Layout } from "./blocks";
import { getCategories, railProducts } from "./catalog";

export function categoryHref(topSlug: string, subId: number) {
  return `/cn/${topSlug}/${subId}`;
}

export async function homeLayout(storeId: number, etaMinutes: number | null): Promise<Layout> {
  const { top, children } = await getCategories();
  const blocks: Block[] = [
    {
      type: "hero_banner",
      id: "hero",
      data: {
        title: etaMinutes ? `Delivered in ${etaMinutes} minutes` : "Groceries in minutes",
        subtitle: "Fresh fruits, daily essentials and more from your nearest store.",
        cta: { label: "Shop dairy", href: categoryHref(top[0]?.slug ?? "", children.get(top[0]?.id ?? 0)?.[0]?.id ?? 0) },
        tone: "green",
      },
    },
  ];
  if (aiEnabled()) {
    blocks.push({
      type: "ai_promo",
      id: "ai",
      data: {
        title: "Just tell us what you need",
        examples: ["Ingredients for paneer butter masala for 4", "Healthy breakfast under ₹300", "Party snacks for 10 people"],
      },
    });
  }
  blocks.push({
    type: "category_grid",
    id: "cats",
    data: {
      title: "Shop by category",
      items: top.map((c) => ({ name: c.name, emoji: c.emoji, href: categoryHref(c.slug, children.get(c.id)?.[0]?.id ?? 0) })),
    },
  });

  const shelves = await Promise.all(
    top.slice(0, 6).map(async (c) => {
      const subIds = (children.get(c.id) ?? []).map((s) => s.id);
      const products = await railProducts(storeId, subIds, 12);
      return { c, products, firstSub: subIds[0] };
    }),
  );
  for (const { c, products, firstSub } of shelves) {
    if (products.length === 0) continue;
    blocks.push({ type: "product_rail", id: `rail-${c.id}`, data: { title: c.name, seeAllHref: categoryHref(c.slug, firstSub), products } });
  }
  return { page: "home", blocks };
}
