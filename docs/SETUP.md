# Setup guide

From zero to a running Tezly on your computer.

## What you need

| Tool | Version | Check with |
|---|---|---|
| Node.js | 20 or newer (built on 24) | `node --version` |
| npm | comes with Node | `npm --version` |
| A Supabase account | free tier | <https://supabase.com> |
| An Anthropic API key | *optional*, for the AI features | <https://console.anthropic.com> |

No Docker is needed: the database is hosted by Supabase.

## Steps

### 1. Install dependencies

```bash
cd tezly            # the project folder
npm install
```

If npm says some packages have install scripts awaiting approval, run:

```bash
npm approve-scripts onnxruntime-node sharp protobufjs
npm rebuild onnxruntime-node sharp
```

(`onnxruntime-node` runs the local embedding model used for semantic search.)

### 2. Set up the database

Follow **[docs/DATABASE.md](DATABASE.md)** steps 1–7: create the Supabase project, fill in `.env.local`,
run the three SQL migrations, `npm run db:seed`, enable email codes, then `npm run check:setup`.

### 3. (Optional) Turn on AI

Add your key to `.env.local`:

```
ANTHROPIC_API_KEY=sk-ant-...
```

This enables:
- **AI search**: try "healthy breakfast under ₹300" in the search box
- **Shopping assistant**: the ✨ button at the bottom right
- **Order support**: "Need help with this order?" on an order page
- **Smarter substitutes**: for out-of-stock items in the cart

The model is **Claude Opus 5.5** (`claude-opus-5-5`); change it with `AI_MODEL=` in `.env.local`.
Without a key the shop still works: search falls back to keyword + semantic search, substitutes come
from the same category, and the AI buttons are hidden.

### 4. Run it

```bash
npm run dev
```

Open <http://localhost:3000>.

### 5. Try the whole flow

1. **Pick a location**: the picker opens automatically. Choose *Gachibowli* (or allow GPS if you're in Hyderabad).
2. **Browse**: the home page shows categories and shelves. The delivery time in the header comes from the nearest store.
3. **Search**: type `milk`, then try `snacks for movie night`.
4. **Cart**: add items, then open **My Cart**. The bill is priced by the server: delivery, handling, small-cart and surge fees, tip and donation.
5. **Log in**: Account → enter your email → type the 6-digit code from the email.
6. **Checkout**: add an address (choose an area), continue, pick a payment method, Pay. The payment is simulated.
   - If the address is served by a different store, items that store lacks are dropped and you're asked to accept the updated cart.
   - "Simulate a failed payment" shows the failure path.
7. **Track**: the order page updates on its own: placed → confirmed → packing → on the way → arrived → delivered.
   Each stage takes `ORDER_SIM_SECONDS` (default 30 s). You can cancel until it's packed.
8. **AI** (with a key): ask the assistant "ingredients for paneer butter masala for 4" and watch it fill the cart. On a delivered order, tell support "the curd was missing".

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at localhost:3000 |
| `npm run build && npm start` | Production build and server |
| `npm test` | Unit tests: pricing, order simulation, LangGraph agent loop (no API key needed) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:seed` | (Re)create demo data incl. embeddings; **deletes all orders** |
| `npm run db:seed:fast` | Same, without embeddings |
| `npm run check:setup` | Diagnose env, schema, seed data, security rules, AI key |
| `GET /api/health` | Same idea while the app runs: DB reachable, product count, AI on/off |

## Deploying (optional)

The app is a standard Next.js app, so it deploys to **Vercel** directly:

1. Push the folder to a GitHub repo (`.env.local` is git-ignored, so it isn't uploaded).
2. Import the repo in Vercel and add the same environment variables in *Project → Settings → Environment Variables*.
3. In Supabase, **Authentication → URL Configuration**: set **Site URL** to your Vercel URL.

Note: the first semantic search on a cold server downloads the embedding model (~90 MB). On serverless
platforms this adds a delay to the first request after each cold start.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Page says "Where should we deliver?" forever | No store serves that point. Pick a preset area. Run `npm run check:setup` to confirm stores exist. |
| `NEXT_PUBLIC_SUPABASE_URL is not set` | `.env.local` missing; restart `npm run dev` after creating it. |
| Search works but no "AI" answer | No `ANTHROPIC_API_KEY`, or the query is 1–2 words (those use fast keyword search on purpose). |
| Assistant says "AI is not configured" | Add `ANTHROPIC_API_KEY` and restart the dev server. |
| First search is slow | The embedding model is loading/downloading once; later searches are fast. |
| `Error: Cannot find module onnxruntime_binding.node` | Run `npm approve-scripts onnxruntime-node && npm rebuild onnxruntime-node`. |
| Checkout: "Some items changed at this store" | Expected: the new address is served by a store with different stock. Accept the updated cart. |
