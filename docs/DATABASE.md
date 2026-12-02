# Database setup (Supabase)

Tezly uses **Supabase**: a hosted Postgres database plus login (Auth) and an automatic API.
The database uses three Postgres extensions:

- **PostGIS** for delivery zones (which store serves a location)
- **pgvector** for AI/semantic search
- **pg_trgm** for typo-tolerant suggestions

This takes about 15 minutes. You don't need Docker.

When you run `npm run dev` with the sample Supabase URL or missing public configuration, Tezly uses demo stores and inventory. Choose a Hyderabad area to browse, search, and price a cart locally. Login and checkout require the Supabase setup below.

---

## 1. Create a Supabase project

1. Go to <https://supabase.com> and sign up (free tier is enough).
2. Click **New project**.
   - **Name:** `tezly`
   - **Database password:** generate one and save it in a password manager (you won't need it for the app, only for direct DB access).
   - **Region:** pick the one closest to you (e.g. *Mumbai (ap-south-1)*).
3. Wait ~2 minutes until the project shows **Healthy**.

## 2. Find your API keys

Open **Project Settings → API Keys**. You need three values:

| What | Where | Goes into `.env.local` as |
|---|---|---|
| Project URL | **Project Settings → Data API** (looks like `https://abcd1234.supabase.co`) | `NEXT_PUBLIC_SUPABASE_URL` |
| Public key | the **publishable** key (`sb_publishable_…`), or on the *Legacy API keys* tab the **anon public** key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Secret key | the **secret** key (`sb_secret_…`), or on the *Legacy API keys* tab the **service_role** key | `SUPABASE_SERVICE_ROLE_KEY` |

> ⚠️ The secret/service_role key bypasses all security rules. Keep it only in `.env.local`
> (git-ignored). Never put it in a variable that starts with `NEXT_PUBLIC_`.

## 3. Create `.env.local`

In the project folder:

```bash
cp .env.example .env.local        # PowerShell: Copy-Item .env.example .env.local
```

Open `.env.local` and paste the three values from step 2.

## 4. Create the tables (run the migrations)

Open **SQL Editor → New query** in the Supabase dashboard, then run these three files **in order**.
For each one, open the file, copy its whole contents, paste into the editor, and click **Run**:

1. `supabase/migrations/0001_schema.sql`: extensions + all tables and indexes
2. `supabase/migrations/0002_functions.sql`: store lookup, search, suggestions, sign-up trigger
3. `supabase/migrations/0003_rls.sql`: security rules (Row Level Security) and grants

Each should finish with **"Success. No rows returned"**.

<details>
<summary>Alternative: Supabase CLI instead of copy-paste</summary>

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF     # the "abcd1234" part of your URL
npx supabase db push                                  # applies supabase/migrations/* in order
```
</details>

**What gets created**

| Table | Holds |
|---|---|
| `stores` | dark stores with a location and a delivery-zone polygon (PostGIS) |
| `categories` | 2-level category tree |
| `products`, `variants` | catalogue; a variant is a pack size ("500 ml") with an MRP |
| `inventory` | per store × variant: price, stock, max per order |
| `pricing_rules` | fees as JSON config: delivery, handling, small-cart, surge, tips |
| `profiles`, `addresses` | user data (one row per Supabase Auth user) |
| `payment_sessions` | opened at checkout; an order exists only after payment |
| `orders`, `order_lines`, `order_events` | orders, their items, and the tracking timeline |
| `riders` | simulated delivery partners |
| `support_tickets` | issues filed by the AI support assistant |

**Security model (RLS):** anyone can read the catalogue. Each user can only see their own addresses,
orders and tickets. Orders, payments and tickets are written only by the server (service key), so a
user can't change an order or a price from the browser.

## 5. Load the demo data (seed)

```bash
npm run db:seed
```

This creates:
- 4 dark stores in Hyderabad: Gachibowli, Madhapur, Kondapur (express) and one wide-area long-tail store
- 14 categories / 35 sub-categories
- 191 products with 210 pack sizes, from made-up brands
- per-store stock (some items deliberately out of stock or missing at some stores, so you can see substitutes in action)
- pricing rules and riders
- **embeddings** for every product. The first run downloads a ~90 MB model once, then takes about a minute.

Re-running the seed wipes and recreates the catalogue **and all orders**. To skip embeddings: `npm run db:seed:fast`.

## 6. Turn on email login codes

The app logs users in with a 6-digit code sent by email.

1. **Authentication → Sign In / Providers → Email**: make sure **Email** is enabled.
2. **Authentication → Emails → Templates**: by default Supabase emails a *link*, but the app needs the *code*.
   Edit **both** the **Magic Link** and the **Confirm signup** templates and add the code, for example:
   ```html
   <h2>Your Tezly login code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```
3. (Optional, recommended) **Authentication → Emails → SMTP Settings**: Supabase's built-in email
   sender only allows a few emails per hour. For anything beyond trying it out, connect a free SMTP
   provider (e.g. Resend, Brevo).

> Tip for testing: **Authentication → Users → Add user → Create new user** (tick *Auto confirm*)
> creates a test account. Then log in with that email; the code still arrives by email.

## 7. Check everything

```bash
npm run check:setup
```

It checks your environment variables, every table, the PostGIS function, the seed data, the security
rules (the public key must *not* be able to read orders), and whether AI is configured.

---

## Changing things later

- **Fees** (delivery ₹35 under ₹149, handling ₹13, small-cart ₹25 under ₹99, surge by store stress):
  edit the JSON in table `pricing_rules` (Table Editor). No code change needed.
- **Store busy-ness / surge**: change `stores.stress_level` (0 to 3). Set `is_disrupted = true` to stop
  a store taking orders.
- **Stock**: edit `inventory.stock`; 0 means out of stock.
- **More products**: add lines in `scripts/catalog-data.ts` and re-run `npm run db:seed`.
- **New migrations**: add `supabase/migrations/0004_….sql` and run it the same way.

## Troubleshooting

| Problem | Fix |
|---|---|
| `extension "postgis" is not available` | Run 0001 in the SQL Editor of a hosted project (PostGIS is preinstalled there). |
| `relation "stores" does not exist` | Migrations weren't run, or ran out of order. Run 0001 → 0002 → 0003. |
| `permission denied for table …` | Re-run `0003_rls.sql` (it contains the grants). |
| Seed: `Missing NEXT_PUBLIC_SUPABASE_URL…` | `.env.local` is missing or in the wrong folder (it must sit next to `package.json`). |
| Seed: `new row violates row-level security` | You put the anon key in `SUPABASE_SERVICE_ROLE_KEY`. Use the secret/service_role key. |
| Login email has a link, no code | Do step 6.2 (add `{{ .Token }}` to the templates). |
| `Email rate limit exceeded` | Built-in email limit hit: wait an hour or set up custom SMTP (step 6.3). |
| Location says "we don't deliver there" | Only the seeded Hyderabad zones are served. Pick a preset area in the location picker. |
