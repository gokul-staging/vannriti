-- Install on the dedicated Vannriti project. Only the Edge Function accesses these rows.
begin;

create table if not exists public.studio_access (
  email text primary key check (lower(trim(email)) = email and length(email) between 3 and 254),
  user_id uuid unique,
  role text not null default 'editor' check (role in ('owner','editor')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  check (role <> 'owner' or enabled)
);
create unique index if not exists studio_one_owner on public.studio_access(role) where role = 'owner';

create table if not exists public.studio_drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  source_ref text not null check (source_ref ~ '^[0-9a-f]{40}$'),
  catalog jsonb not null check (jsonb_typeof(catalog)='object' and octet_length(catalog::text) < 400000),
  revision uuid not null default gen_random_uuid(),
  saved_at timestamptz not null default now()
);
alter table public.studio_access enable row level security;
alter table public.studio_drafts enable row level security;
revoke all on public.studio_access, public.studio_drafts from public, anon, authenticated;
grant select,insert,update on public.studio_access to service_role;
grant select,insert,update,delete on public.studio_drafts to service_role;

-- A new account can only use an address approved by the owner. Pin it to the
-- immutable Auth user ID and reject subsequent changes to a different address.
create schema if not exists studio_private;
revoke all on schema studio_private from public, anon, authenticated;
create or replace function studio_private.check_registration()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if lower(new.email) is distinct from lower(old.email) then
      raise exception 'Account address changes are disabled for studio accounts';
    end if;
    return new;
  end if;
  update public.studio_access
     set user_id = new.id
   where email=lower(new.email) and enabled and (user_id is null or user_id=new.id);
  if not found then
    raise exception 'Studio registration is by invitation only';
  end if;
  return new;
end;
$$;
revoke all on function studio_private.check_registration() from public, anon, authenticated;
drop trigger if exists vannriti_invitation on auth.users;
create trigger vannriti_invitation before insert or update of email on auth.users
  for each row execute function studio_private.check_registration();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('studio-drafts','studio-drafts',false,2097152,array['image/jpeg','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- Submissions go through the Edge Function. A less restrictive policy created
-- in the future for another bucket cannot expose this private one.
drop policy if exists studio_private_images on storage.objects;
create policy studio_private_images on storage.objects as restrictive for all
  to anon,authenticated using (bucket_id <> 'studio-drafts')
  with check (bucket_id <> 'studio-drafts');

notify pgrst, 'reload schema';
commit;
