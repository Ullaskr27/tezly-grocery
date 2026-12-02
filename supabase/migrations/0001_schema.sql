-- Tezly schema. Run in order: 0001 → 0002 → 0003.
-- Works on a hosted Supabase project (SQL editor) or with `supabase db push`.

-- Supabase keeps extensions in the "extensions" schema (already on the default search_path).
create extension if not exists postgis with schema extensions;
create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------- Stores and delivery zones ----------
create table if not exists stores (
  id            serial primary key,
  name          text not null,
  type          text not null check (type in ('express','longtail','night','pharmacy')),
  location      geography(Point, 4326) not null,
  service_area  geography(Polygon, 4326) not null,
  prep_minutes  int not null default 4,          -- base picking/packing time
  stress_level  smallint not null default 0,     -- 0 calm … 3 overloaded (drives surge)
  is_disrupted  boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists stores_area_gix on stores using gist (service_area);

-- ---------- Catalogue ----------
create table if not exists categories (
  id         serial primary key,
  parent_id  int references categories(id) on delete cascade,
  name       text not null,
  slug       text not null unique,
  emoji      text not null default '🛒',
  sort       int not null default 0
);

create table if not exists products (
  id           serial primary key,
  name         text not null,
  brand        text not null,
  category_id  int not null references categories(id),   -- always a level-2 category
  description  text not null default '',
  attributes   jsonb not null default '{}',
  emoji        text not null default '🛒',
  tags         text not null default '',          -- space-separated keywords
  search_tsv   tsvector generated always as (
                 setweight(to_tsvector('english', coalesce(name,'')), 'A') ||
                 setweight(to_tsvector('english', coalesce(brand,'')), 'B') ||
                 setweight(to_tsvector('english', coalesce(description,'') || ' ' || coalesce(tags,'')), 'C')
               ) stored,
  embedding    vector(384)   -- all-MiniLM-L6-v2 via Transformers.js
);
create index if not exists products_tsv_gin on products using gin (search_tsv);
create index if not exists products_name_trgm on products using gin (name gin_trgm_ops);
create index if not exists products_embedding_hnsw on products using hnsw (embedding vector_cosine_ops);

create table if not exists variants (
  id          serial primary key,
  product_id  int not null references products(id) on delete cascade,
  unit_label  text not null,          -- "500 ml", "2 x 1 kg"
  mrp         numeric(10,2) not null
);

create table if not exists inventory (
  store_id       int not null references stores(id) on delete cascade,
  variant_id     int not null references variants(id) on delete cascade,
  price          numeric(10,2) not null,
  stock          int not null default 0,
  max_per_order  int not null default 6,
  primary key (store_id, variant_id)
);
create index if not exists inventory_variant_idx on inventory(variant_id);

-- Fees, surge, tips: config, not code.
create table if not exists pricing_rules (
  id      int primary key default 1 check (id = 1),
  rules   jsonb not null
);

-- ---------- Users ----------
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text,
  phone       text,
  created_at  timestamptz not null default now()
);

create table if not exists addresses (
  id          serial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  label       text not null default 'Home',
  line1       text not null,
  area        text not null default '',
  lat         double precision not null,
  lng         double precision not null,
  created_at  timestamptz not null default now()
);
create index if not exists addresses_user_idx on addresses(user_id);

-- ---------- Checkout and orders ----------
create table if not exists payment_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  store_id    int not null references stores(id),
  address_id  int not null references addresses(id),
  lines       jsonb not null,          -- [{variant_id, qty}]
  bill        jsonb not null,          -- priced bill at session time
  amount      numeric(10,2) not null,
  status      text not null default 'open' check (status in ('open','paid','expired','failed')),
  expires_at  timestamptz not null default now() + interval '15 minutes',
  created_at  timestamptz not null default now()
);

create table if not exists riders (
  id      serial primary key,
  name    text not null,
  rating  numeric(2,1) not null default 4.7
);

create table if not exists orders (
  id                serial primary key,
  user_id           uuid not null references auth.users(id) on delete cascade,
  store_id          int not null references stores(id),
  address_snapshot  jsonb not null,
  bill              jsonb not null,
  payment_mode      text not null,
  status            text not null default 'placed',
  rider_id          int references riders(id),
  eta_minutes       int not null,
  placed_at         timestamptz not null default now(),
  delivered_at      timestamptz
);
create index if not exists orders_user_idx on orders(user_id, placed_at desc);

create table if not exists order_lines (
  order_id    int not null references orders(id) on delete cascade,
  variant_id  int not null references variants(id),
  name        text not null,
  unit_label  text not null,
  emoji       text not null,
  qty         int not null,
  unit_price  numeric(10,2) not null,
  mrp         numeric(10,2) not null,
  primary key (order_id, variant_id)
);

create table if not exists order_events (
  id        serial primary key,
  order_id  int not null references orders(id) on delete cascade,
  status    text not null,
  at        timestamptz not null default now(),
  note      text
);
create index if not exists order_events_order_idx on order_events(order_id, at);

-- ---------- AI ----------
create table if not exists support_tickets (
  id                 serial primary key,
  order_id           int not null references orders(id) on delete cascade,
  user_id            uuid not null references auth.users(id) on delete cascade,
  issue_type         text not null,
  details            text not null,
  proposed_refund    numeric(10,2) not null default 0,
  status             text not null default 'open' check (status in ('open','auto_approved','needs_review','closed')),
  created_at         timestamptz not null default now()
);
