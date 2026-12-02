-- Row Level Security.
-- Catalogue data is public read-only. User data is visible only to its owner.
-- Orders, payment sessions and tickets are written only by the server (service role key),
-- which bypasses RLS, so users can read them but never write them directly.

alter table stores           enable row level security;
alter table categories       enable row level security;
alter table products         enable row level security;
alter table variants         enable row level security;
alter table inventory        enable row level security;
alter table pricing_rules    enable row level security;
alter table riders           enable row level security;
alter table profiles         enable row level security;
alter table addresses        enable row level security;
alter table payment_sessions enable row level security;
alter table orders           enable row level security;
alter table order_lines      enable row level security;
alter table order_events     enable row level security;
alter table support_tickets  enable row level security;

-- Public catalogue
create policy "public read stores"     on stores        for select using (true);
create policy "public read categories" on categories    for select using (true);
create policy "public read products"   on products      for select using (true);
create policy "public read variants"   on variants      for select using (true);
create policy "public read inventory"  on inventory     for select using (true);
create policy "public read pricing"    on pricing_rules for select using (true);
create policy "public read riders"     on riders        for select using (true);

-- Own profile
create policy "own profile read"   on profiles for select using (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id);

-- Own addresses (full CRUD)
create policy "own addresses read"   on addresses for select using (auth.uid() = user_id);
create policy "own addresses insert" on addresses for insert with check (auth.uid() = user_id);
create policy "own addresses update" on addresses for update using (auth.uid() = user_id);
create policy "own addresses delete" on addresses for delete using (auth.uid() = user_id);

-- Read-only views of own orders
create policy "own sessions read" on payment_sessions for select using (auth.uid() = user_id);
create policy "own orders read"   on orders           for select using (auth.uid() = user_id);
create policy "own lines read"    on order_lines      for select
  using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "own events read"   on order_events     for select
  using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "own tickets read"  on support_tickets  for select using (auth.uid() = user_id);

-- Explicit grants for the API roles (newer Supabase projects don't always grant these automatically).
-- RLS above still decides which rows each role can see.
grant usage on schema public to anon, authenticated;
grant select on stores, categories, products, variants, inventory, pricing_rules, riders to anon, authenticated;
grant select, update on profiles to authenticated;
grant select, insert, update, delete on addresses to authenticated;
grant usage, select on sequence addresses_id_seq to authenticated;
grant select on payment_sessions, orders, order_lines, order_events, support_tickets to authenticated;
grant execute on function resolve_stores(double precision, double precision) to anon, authenticated;
grant execute on function search_products(int, text, int, int) to anon, authenticated;
grant execute on function match_products(int, vector, int) to anon, authenticated;
grant execute on function suggest_products(text, int) to anon, authenticated;

-- The server (seed script, checkout, support) uses the service_role key: full access, RLS bypassed.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
