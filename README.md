# Tezly — groceries in minutes

A personal quick-commerce app (10-minute grocery delivery) with an AI shopping assistant.
It is built from the Blinkit reverse-engineering study in `../blinkit-study/`, but has its own name, design and data.

**Stack:** Next.js 15 · TypeScript · Tailwind · Supabase (Postgres + PostGIS + pgvector + Auth) ·
LangChain + LangGraph · Claude Opus 5.5 · Transformers.js (local embeddings)

## Features

- **Location → nearest dark store → stock, prices and delivery time** (PostGIS delivery zones)
- Home feed built from server-defined blocks, category pages, product pages with pack sizes, similar products
- Search with autosuggest and typo-tolerant matching, plus semantic (vector) search
- Cart priced by the server: delivery / handling / small-cart / surge fees, tip, donation; quantities capped to stock
- Store-switch handling: unavailable items are flagged, with replacement suggestions
- Email-code login, saved addresses, checkout → payment session → mock payment → order
- Live order tracking (simulated store, rider and timeline), cancellation before packing, reorder
- **AI (optional, needs an Anthropic key):**
  - natural-language search ("healthy breakfast under ₹300") — *LangChain*
  - shopping assistant that searches, plans meals and edits your cart — *LangGraph agent*
  - order support assistant that files issues and refunds by a fixed rule — *LangGraph agent*
  - smarter substitutes for out-of-stock items — *LangChain*

## Quick start

```bash
npm install
cp .env.example .env.local      # then fill in your Supabase keys
# run supabase/migrations/0001→0003 in the Supabase SQL editor
npm run db:seed
npm run check:setup
npm run dev                      # http://localhost:3000
```

Full guides:
- **[docs/SETUP.md](docs/SETUP.md)**: install, run, try the whole flow, deploy, troubleshoot
- **[docs/DATABASE.md](docs/DATABASE.md)**: Supabase project, keys, migrations, seed, email login, RLS
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: how it works, LangChain vs LangGraph, what came from the Blinkit study

## Scripts

`npm run dev` · `npm run build` · `npm test` · `npm run typecheck` · `npm run lint` ·
`npm run db:seed` · `npm run db:seed:fast` · `npm run check:setup`

---
Personal learning project. Brands, prices, stores, riders and payments are simulated.
