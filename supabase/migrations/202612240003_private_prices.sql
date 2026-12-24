-- A single versioned price list for the approved Studio team. It never forms
-- part of a catalog, user draft, GitHub commit or public shop response.
begin;
create table public.studio_prices (
  id smallint primary key default 1 check (id = 1),
  entries jsonb not null default '[]'::jsonb
    check (jsonb_typeof(entries) = 'array' and octet_length(entries::text) <= 400000),
  revision uuid not null default gen_random_uuid(),
  saved_at timestamptz
);
alter table public.studio_prices enable row level security;
revoke all on public.studio_prices from public, anon, authenticated, service_role;
grant select, update(entries, revision, saved_at) on public.studio_prices to service_role;
insert into public.studio_prices (id) values (1);
notify pgrst, 'reload schema';
commit;
