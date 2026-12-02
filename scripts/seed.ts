import { config } from "dotenv";
config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";
import { CATALOG, RIDERS, STORES } from "./catalog-data";
import { DEFAULT_RULES } from "../src/lib/pricing";
import { embed, productText, toPgVector } from "../src/lib/embeddings";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const withEmbeddings = !process.argv.includes("--no-embeddings");

// Deterministic pseudo-random so every seed gives the same stock picture.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function circleWkt(lat: number, lng: number, radiusM: number, steps = 32): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    const dLat = (radiusM / 111_320) * Math.cos(a);
    const dLng = (radiusM / (111_320 * Math.cos((lat * Math.PI) / 180))) * Math.sin(a);
    pts.push(`${(lng + dLng).toFixed(6)} ${(lat + dLat).toFixed(6)}`);
  }
  return `SRID=4326;POLYGON((${pts.join(",")}))`;
}

async function must<T>(p: PromiseLike<{ data: T; error: unknown }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error) {
    console.error(`✗ ${what}:`, error);
    process.exit(1);
  }
  return data as NonNullable<T>;
}

async function main() {
  console.log("→ Clearing catalogue tables");
  // Order matters because of foreign keys. Orders reference variants/stores, so they go first.
  const keyColumn: Record<string, string> = {
    support_tickets: "id", order_events: "id", order_lines: "order_id", orders: "id", payment_sessions: "id",
    inventory: "store_id", variants: "id", products: "id", categories: "id", stores: "id", riders: "id",
  };
  for (const [table, col] of Object.entries(keyColumn)) {
    // delete() needs a filter; "column is not null" matches every row.
    await must(sb.from(table).delete().not(col, "is", null), `clear ${table}`);
  }

  console.log("→ Stores and delivery zones");
  const stores = await must(
    sb
      .from("stores")
      .insert(
        STORES.map((s) => ({
          name: s.name,
          type: s.type,
          location: `SRID=4326;POINT(${s.lng} ${s.lat})`,
          service_area: circleWkt(s.lat, s.lng, s.radiusM),
          prep_minutes: s.prep,
          stress_level: s.stress,
        })),
      )
      .select("id,name,type"),
    "insert stores",
  );

  console.log("→ Pricing rules and riders");
  await must(sb.from("pricing_rules").upsert({ id: 1, rules: DEFAULT_RULES }), "pricing rules");
  await must(sb.from("riders").insert(RIDERS.map((name, i) => ({ name, rating: 4.5 + (i % 5) / 10 }))), "riders");

  console.log("→ Categories");
  let sort = 0;
  const subIdByName = new Map<string, { id: number; topName: string }>();
  for (const top of CATALOG) {
    const [t] = await must(
      sb.from("categories").insert({ name: top.name, slug: slugify(top.name), emoji: top.emoji, sort: sort++ }).select("id"),
      "top category",
    );
    const subs = await must(
      sb
        .from("categories")
        .insert(top.subs.map((s, i) => ({ parent_id: t.id, name: s.name, slug: slugify(`${top.name}-${s.name}`), emoji: s.emoji, sort: i })))
        .select("id,name"),
      "sub categories",
    );
    subs.forEach((s: { id: number; name: string }) => subIdByName.set(`${top.name}/${s.name}`, { id: s.id, topName: top.name }));
  }

  console.log("→ Products and variants");
  const productRows: { name: string; brand: string; category_id: number; description: string; emoji: string; tags: string; attributes: object; _units: { unit: string; mrp: number }[]; _cat: string }[] = [];
  for (const top of CATALOG) {
    for (const sub of top.subs) {
      const cat = subIdByName.get(`${top.name}/${sub.name}`)!;
      for (const line of sub.items) {
        const [name, brand, unitsRaw, tagsRaw] = line.split("|").map((s) => s.trim());
        const units = unitsRaw.split(",").map((u) => {
          const [unit, mrp] = u.split(":").map((x) => x.trim());
          return { unit, mrp: Number(mrp) };
        });
        productRows.push({
          name,
          brand,
          category_id: cat.id,
          description: `${brand} ${name}. Fresh stock delivered from your nearest Tezly store in minutes.`,
          emoji: sub.emoji,
          tags: tagsRaw,
          attributes: { category: sub.name, shelf_life: sub.name.match(/Vegetables|Fruits|Milk|Bread|Chicken|Fish/) ? "2-5 days" : "6+ months" },
          _units: units,
          _cat: `${top.name} ${sub.name}`,
        });
      }
    }
  }
  const inserted = await must(
    sb
      .from("products")
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- drop helper fields before insert
      .insert(productRows.map(({ _units, _cat, ...p }) => p))
      .select("id,name"),
    "products",
  );
  const variantRows = inserted.flatMap((p: { id: number }, i: number) => productRows[i]._units.map((u) => ({ product_id: p.id, unit_label: u.unit, mrp: u.mrp })));
  const variants = await must(sb.from("variants").insert(variantRows).select("id,product_id,mrp"), "variants");

  console.log("→ Inventory per store");
  const inv: { store_id: number; variant_id: number; price: number; stock: number; max_per_order: number }[] = [];
  for (const store of stores as { id: number; type: string }[]) {
    for (const v of variants as { id: number; mrp: number }[]) {
      const r = rand();
      // Express stores skip ~8% of items and have ~6% out of stock; the long-tail store stocks everything.
      if (store.type === "express" && r < 0.08) continue;
      const discount = rand() < 0.55 ? Math.round(rand() * 20) / 100 : 0; // up to 20% off on ~half the items
      inv.push({
        store_id: store.id,
        variant_id: v.id,
        price: Math.max(1, Math.round(Number(v.mrp) * (1 - discount))),
        stock: store.type === "express" && r < 0.14 ? 0 : 3 + Math.floor(rand() * 40),
        max_per_order: 6,
      });
    }
  }
  for (let i = 0; i < inv.length; i += 500) await must(sb.from("inventory").insert(inv.slice(i, i + 500)), "inventory");

  if (withEmbeddings) {
    console.log("→ Embeddings (first run downloads a ~25 MB model)");
    const texts = productRows.map((p) => productText({ ...p, tags: p.tags.split(/\s+/), category: p._cat }));
    for (let i = 0; i < texts.length; i += 32) {
      const vecs = await embed(texts.slice(i, i + 32));
      await Promise.all(
        vecs.map((v, j) => must(sb.from("products").update({ embedding: toPgVector(v) }).eq("id", inserted[i + j].id), "embedding")),
      );
      process.stdout.write(`  ${Math.min(i + 32, texts.length)}/${texts.length}\r`);
    }
    console.log();
  }

  console.log(`✓ Seeded ${stores.length} stores, ${inserted.length} products, ${variants.length} variants, ${inv.length} inventory rows.`);
}

main();
