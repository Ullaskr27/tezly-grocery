-- Database functions called from the app through supabase.rpc(...)

-- Which stores serve this point? Ordered: express first, then nearest.
create or replace function resolve_stores(p_lat double precision, p_lng double precision)
returns table (id int, name text, type text, prep_minutes int, stress_level smallint,
               is_disrupted boolean, distance_m double precision)
language sql stable as $$
  select s.id, s.name, s.type, s.prep_minutes, s.stress_level, s.is_disrupted,
         st_distance(s.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) as distance_m
  from stores s
  where st_covers(s.service_area, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography)
  order by (s.type <> 'express'), distance_m;
$$;

-- Keyword search limited to what one store stocks.
create or replace function search_products(p_store int, p_query text, p_limit int default 24, p_offset int default 0)
returns table (product_id int, score real)
language sql stable as $$
  with q as (select websearch_to_tsquery('english', p_query) as tsq)
  select p.id, (ts_rank(p.search_tsv, q.tsq) + similarity(p.name, p_query))::real as score
  from products p, q
  where (p.search_tsv @@ q.tsq or p.name % p_query or p.name ilike '%' || p_query || '%')
    and exists (select 1 from variants v join inventory i on i.variant_id = v.id
                where v.product_id = p.id and i.store_id = p_store)
  order by score desc, p.id
  limit p_limit offset p_offset;
$$;

-- Semantic search (pgvector), limited to one store.
create or replace function match_products(p_store int, p_embedding vector(384), p_limit int default 24)
returns table (product_id int, similarity real)
language sql stable as $$
  select p.id, (1 - (p.embedding <=> p_embedding))::real as similarity
  from products p
  where p.embedding is not null
    and exists (select 1 from variants v join inventory i on i.variant_id = v.id
                where v.product_id = p.id and i.store_id = p_store)
  order by p.embedding <=> p_embedding
  limit p_limit;
$$;

-- Autosuggest: product names starting with / similar to the typed text.
create or replace function suggest_products(p_query text, p_limit int default 6)
returns table (name text)
language sql stable as $$
  select distinct on (lower(p.name)) p.name
  from products p
  where p.name ilike p_query || '%' or p.name ilike '% ' || p_query || '%' or p.name % p_query
  order by lower(p.name), similarity(p.name, p_query) desc
  limit p_limit;
$$;

-- Create a profile row whenever someone signs up.
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, phone) values (new.id, new.phone) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();
