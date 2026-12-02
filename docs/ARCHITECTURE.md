# Architecture

Tezly is one **Next.js 15** app (pages + API routes) on **Supabase** (Postgres + PostGIS + pgvector + Auth).
AI runs through **LangChain** (single-step tasks) and **LangGraph** (multi-step agents) with **Claude Opus 5.5**.
The design comes from the Blinkit study in `../blinkit-study/` (see `DESIGN.md` there).

```
Browser (React)                        Next.js server                         Supabase
───────────────                        ──────────────                         ────────
local cart (localStorage) ──price──▶  /api/cart/price ── priceCart() ──────▶ inventory, pricing_rules
location picker ──────────────────▶  /api/location ─── resolve_stores() ──▶ stores (PostGIS zones)
home / category / product pages ◀──  server components + layouts.ts ──────▶ products, variants
search box ───────────────────────▶  /api/ai/search ── LangChain + hybrid ─▶ search_products / match_products
checkout ─────────────────────────▶  /api/checkout/session → /pay ────────▶ payment_sessions → orders
order page (polls) ───────────────▶  /api/orders/[id] ── simulateStatus() ─▶ orders, order_events
✨ assistant ─────────────────────▶  /api/ai/chat ──── LangGraph agent ────▶ (tools call the same libs)
order support chat ───────────────▶  /api/ai/support ─ LangGraph agent ────▶ support_tickets
```

## Ideas taken from the Blinkit study

| Blinkit pattern | Tezly implementation |
|---|---|
| Location decides store, stock, price and ETA | `resolve_stores(lat,lng)` (PostGIS `ST_Covers` on store polygons) → `tz_loc` cookie → every page queries that store's `inventory` |
| Cart lives in the browser; the server prices it | `providers.tsx` keeps lines in localStorage; `/api/cart/price` → `priceCart()` is the only place money is computed |
| Fees are config | `pricing_rules.rules` JSON; `src/lib/pricing.ts` is a pure function with unit tests |
| Store switch drops items | `priceCart()` returns `dropped` and `capped`; checkout refuses to open a payment session until the shopper accepts the changed cart; the cart offers substitutes |
| `createOrder` = payment session, not an order | `payment_sessions` row (15 min) → mock pay → `orders` row |
| Server-driven UI | `src/lib/blocks.ts` block types, `layouts.ts` builds the home feed, `components/blocks.tsx` renders it (`/api/layout/home` exposes the same JSON) |
| Tracking polls at a server-chosen interval | `refreshAfterMs` in the order response (10 s while live, `null` when done) |
| WebMCP agent tools: tiers, opaque handles, absolute quantities, no pay tool | The shopping agent's tools in `src/lib/ai/shopping-agent.ts` follow the same rules |

## Folder map

```
supabase/migrations/   0001 schema · 0002 functions · 0003 RLS + grants
scripts/               seed.ts, catalog-data.ts (demo catalogue), check-setup.ts
src/lib/
  config.ts            app name, preset areas, sim speed
  types.ts             shared types
  pricing.ts           priceCart() + estimateEta(): pure, tested
  orderSim.ts          simulateStatus(): order stages from elapsed time, tested
  catalog.ts           location → store, catalogue queries, server cart pricing
  orders.ts            payment session, place order, order view, cancel
  blocks.ts, layouts.ts  server-driven UI
  embeddings.ts        local MiniLM embeddings (Transformers.js, 384-d)
  supabase/            browser / server / admin clients
  ai/
    model.ts           ChatAnthropic config (Opus 5.5, adaptive thinking, effort, fallback)
    chains.ts          LangChain: parseShoppingQuery, pickSubstitutes
    recipe.ts          planRecipe: the recipe feature (yours to build)
    search.ts          hybrid search (keyword + vector, RRF) + AI search + substitutes
    graph.ts           LangGraph agent loop shared by both agents
    shopping-agent.ts  LangGraph shopping assistant + tools
    support-agent.ts   LangGraph support assistant + tools + refund rule
src/app/               pages (/, /cn, /p, /s, /checkout, /orders, /account, /login) and /api routes
src/components/        header, cart drawer, location picker, product tiles, blocks, chat
```

## AI: LangChain vs LangGraph

**LangChain** handles *one model call with a checked result*: `prompt | model.withStructuredOutput(zodSchema)`.
All three chains use Claude's native structured output (`method: "jsonSchema"`), so the result always matches
the schema.

| Chain | Input → output | Used by |
|---|---|---|
| `parseShoppingQuery` | "snacks for 10 under ₹50 each" → `{search_terms[], max_price, answer}` | search page |
| `planRecipe` (`recipe.ts`) | dish + servings → ingredients with search terms, pantry staples flagged. **Not built yet: write it yourself.** | assistant tool `plan_meal` |
| `pickSubstitutes` | unavailable item + candidates → best 1–3 with a short reason | cart drawer, assistant tool |

**LangGraph** handles *agents that loop*: the model decides which tool to call, sees the result, and decides again.

```
START → agent ──tool calls?──yes──▶ tools ──▶ agent
                └────no──▶ END
```

`buildAgentGraph()` (in `graph.ts`) is shared by both agents. Per-request data (cart, store, user) travels in
`config.configurable.ctx`, so tools can change the cart and the API route returns the new cart to the browser.
The agent is stateless between requests: the browser sends the conversation each time.

| Agent | Tools | Guard rails |
|---|---|---|
| Shopping assistant | `search_products`, `get_cart`, `set_cart_items`, `clear_cart`, `suggest_substitutes`, `plan_meal`, `list_orders`, `proceed_to_checkout` | handles only from search results; absolute quantities; server caps to stock; can't pay; recursion limit 16 |
| Support assistant | `report_issue`, `cancel_order` | refund amount decided by a fixed rule (≤ ₹100 and delivered < 48 h → auto-approve, else human review), never by the model; cancel only before packing |

**Model settings** (`ai/model.ts`): `claude-opus-5-5`, adaptive thinking, `effort` low for chains and medium for
agents, no temperature (Opus 5.5 rejects sampling parameters). The server-side fallback beta is enabled, so a
request declined by a safety classifier is retried on a fallback model. Refusals are detected (`stop_reason`)
and turned into a polite message.

**Embeddings** run locally (Transformers.js, `Xenova/all-MiniLM-L6-v2`) so semantic search needs no extra API key.
Hybrid search merges Postgres full-text ranking and pgvector cosine similarity with reciprocal-rank fusion.

## Testing

- `npm test`: pricing rules (including the exact ₹59 → ₹132 Blinkit example), order simulation, and the
  LangGraph loop driven by a scripted fake model (checks tool calls, context passing, system prompt placement).
- The SQL migrations were run against real Postgres with PostGIS, pgvector and pg_trgm (PGlite) and every
  function was exercised (`resolve_stores`, `search_products`, `match_products`, `suggest_products`, sign-up trigger).
- `npm run check:setup` verifies a live Supabase project, including that RLS hides orders from the public key.

## Not built yet (next steps)

- Real payments (e.g. Razorpay test mode) in place of the mock.
- Phone OTP (needs an SMS provider in Supabase) in place of email OTP.
- Map-based address pin (currently: GPS or a preset area).
- An MCP server exposing the shopping tools to external agents.
- An admin panel for stock and pricing rules (use the Supabase Table Editor for now).
- Streaming assistant replies (SSE).
