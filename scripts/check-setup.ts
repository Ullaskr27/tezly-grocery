/* eslint-disable @typescript-eslint/no-unused-expressions -- `cond ? ok() : bad()` reads clearly in a checklist script */
import { config } from "dotenv";
config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js";

const ok = (m: string) => console.log(`  ✓ ${m}`);
const bad = (m: string, fix: string) => {
  console.log(`  ✗ ${m}\n    → ${fix}`);
  failures++;
};
let failures = 0;

async function main() {
  console.log("\n1. Environment (.env.local)");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let validUrl = false;
  try {
    const projectUrl = new URL(url ?? "");
    validUrl = ["http:", "https:"].includes(projectUrl.protocol) && projectUrl.hostname !== "your-project-ref.supabase.co";
  } catch {
    // A missing or malformed URL is reported with the other setup issues.
  }
  validUrl ? ok("NEXT_PUBLIC_SUPABASE_URL") : bad("NEXT_PUBLIC_SUPABASE_URL is missing, invalid, or a placeholder", "enter your Supabase project URL in .env.local (docs/DATABASE.md step 3)");
  anon ? ok("NEXT_PUBLIC_SUPABASE_ANON_KEY") : bad("NEXT_PUBLIC_SUPABASE_ANON_KEY missing", "Supabase → Project Settings → API keys → anon/publishable");
  service ? ok("SUPABASE_SERVICE_ROLE_KEY") : bad("SUPABASE_SERVICE_ROLE_KEY missing", "Supabase → Project Settings → API keys → service_role/secret");
  if (!validUrl || !url || !anon || !service) {
    process.exitCode = 1;
    return;
  }

  console.log("\n2. Database schema");
  const admin = createClient(url, service, { auth: { persistSession: false } });
  for (const t of ["stores", "categories", "products", "variants", "inventory", "pricing_rules", "addresses", "orders", "support_tickets"]) {
    const { error } = await admin.from(t).select("*", { head: true, count: "exact" });
    error ? bad(`table ${t}: ${error.message}`, "run supabase/migrations/0001…0003 in the SQL editor (docs/DATABASE.md step 4)") : ok(`table ${t}`);
  }
  const rpc = await admin.rpc("resolve_stores", { p_lat: 17.4401, p_lng: 78.3489 });
  rpc.error ? bad(`function resolve_stores: ${rpc.error.message}`, "run supabase/migrations/0002_functions.sql") : ok("function resolve_stores (PostGIS)");

  console.log("\n3. Seed data");
  const counts = await Promise.all(
    ["stores", "products", "inventory"].map(async (t) => [t, (await admin.from(t).select("*", { head: true, count: "exact" })).count ?? 0] as const),
  );
  for (const [t, n] of counts) n > 0 ? ok(`${t}: ${n} rows`) : bad(`${t} is empty`, "run: npm run db:seed");
  const emb = await admin.from("products").select("id", { head: true, count: "exact" }).not("embedding", "is", null);
  (emb.count ?? 0) > 0 ? ok(`embeddings: ${emb.count} products`) : console.log("  • no embeddings yet (semantic search off) → npm run db:seed");
  if (!rpc.error) (rpc.data?.length ?? 0) > 0 ? ok(`Gachibowli is served by ${rpc.data.length} store(s)`) : bad("no store serves Gachibowli", "run: npm run db:seed");

  console.log("\n4. Public access (anon key + RLS)");
  const pub = createClient(url, anon, { auth: { persistSession: false } });
  const p = await pub.from("products").select("id").limit(1);
  p.error ? bad(`anon can't read products: ${p.error.message}`, "run supabase/migrations/0003_rls.sql") : ok("anon can read the catalogue");
  const o = await pub.from("orders").select("id").limit(1);
  !o.error && (o.data?.length ?? 0) === 0 ? ok("anon cannot see orders") : bad("orders are readable without login", "re-run 0003_rls.sql");

  console.log("\n5. AI");
  process.env.ANTHROPIC_API_KEY
    ? ok(`ANTHROPIC_API_KEY set (model: ${process.env.AI_MODEL ?? "claude-opus-5-5"})`)
    : console.log("  • ANTHROPIC_API_KEY not set — the shop works; AI search, assistant and support chat stay off");

  console.log(failures ? `\n${failures} problem(s) found.\n` : "\nAll good. Run: npm run dev\n");
  process.exitCode = failures ? 1 : 0;
}

main();
