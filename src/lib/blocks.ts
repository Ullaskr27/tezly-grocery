import type { ProductCard } from "./types";

export type Block =
  | { type: "hero_banner"; id: string; data: { title: string; subtitle: string; cta?: { label: string; href: string }; tone: "green" | "yellow" | "blue" } }
  | { type: "category_grid"; id: string; data: { title: string; items: { name: string; emoji: string; href: string }[] } }
  | { type: "product_rail"; id: string; data: { title: string; seeAllHref?: string; products: ProductCard[] } }
  | { type: "product_grid"; id: string; data: { title?: string; products: ProductCard[] } }
  | { type: "notice"; id: string; data: { text: string; tone: "info" | "warning" } }
  | { type: "ai_promo"; id: string; data: { title: string; examples: string[] } };

export interface Layout {
  page: string;
  blocks: Block[];
}
