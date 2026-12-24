-- Removing a revoked editor only clears their Team access entry. Auth and
-- private drafts are separate. A later owner invitation reconnects the same
-- identity, which the Edge Function must explicitly unban before enabling.
begin;

create or replace function studio_private.link_existing_editor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'editor' and new.user_id is null then
    new.user_id := (
      select id from auth.users
       where lower(email) = new.email and deleted_at is null
    );
  end if;
  return new;
end;
$$;
revoke all on function studio_private.link_existing_editor() from public, anon, authenticated;
drop trigger if exists studio_reinvite on public.studio_access;
create trigger studio_reinvite before insert on public.studio_access
  for each row execute function studio_private.link_existing_editor();

-- The server can remove only an exact, already disabled editor. A stale
-- button cannot delete an account that the owner has since restored.
create or replace function public.studio_remove_revoked_editor(target_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.studio_access
    where email = lower(target_email) and role = 'editor' and enabled is false;
  return found;
end;
$$;
revoke all on function public.studio_remove_revoked_editor(text) from public, anon, authenticated;
grant execute on function public.studio_remove_revoked_editor(text) to service_role;
notify pgrst, 'reload schema';
commit;
