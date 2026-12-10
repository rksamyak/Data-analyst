-- Private CRM: only the addresses in private.allowed_emails may sign up or read any data.
-- Safe to run more than once. Replace the example.com addresses with the real ones before the first run.
-- To change who has access later, edit that table.
create table if not exists private.allowed_emails (
  email text primary key check (email = lower(email)),
  role public.app_role not null
);
revoke all on private.allowed_emails from public, anon, authenticated;
insert into private.allowed_emails (email, role) values
  ('owner@example.com', 'owner'),
  ('teammate@example.com', 'admin')
on conflict (email) do nothing;

-- True when the signed-in account's current email is on the list.
create or replace function private.is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join private.allowed_emails a on a.email = lower(u.email)
                 where u.id = auth.uid())
$$;
grant execute on function private.is_allowed() to authenticated;

-- Block everyone else from creating an account or changing to another address.
create or replace function private.enforce_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.allowed_emails where email = lower(new.email)) then
    raise exception 'This email is not allowed to access this CRM';
  end if;
  return new;
end $$;
drop trigger if exists enforce_allowlist on auth.users;
create trigger enforce_allowlist before insert or update of email on auth.users
  for each row execute function private.enforce_allowlist();

drop trigger if exists enforce_allowlist on public.invitations;
create trigger enforce_allowlist before insert or update of email on public.invitations
  for each row execute function private.enforce_allowlist();

-- Accounts that already exist but are not listed lose all access. Restrictive policies are ANDed with the rest.
do $$
declare t text;
begin
  foreach t in array array['organizations','profiles','teams','team_members','invitations','activities',
                           'notifications','attachments','companies','contacts','leads','deals','tasks'] loop
    execute format('drop policy if exists allowlist_only on public.%I', t);
    execute format('create policy allowlist_only on public.%I as restrictive for all to authenticated
      using ((select private.is_allowed())) with check ((select private.is_allowed()))', t);
  end loop;
end $$;
drop policy if exists allowlist_only on storage.objects;
create policy allowlist_only on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('avatars','attachments') or (select private.is_allowed()))
  with check (bucket_id not in ('avatars','attachments') or (select private.is_allowed()));

-- Both people share one workspace, whether they sign up with Google, a password or an invite link.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare meta jsonb := coalesce(new.raw_user_meta_data, '{}');
        oid uuid; r public.app_role;
        nm text := coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1));
        orgname text := coalesce(nullif(trim(meta ->> 'org_name'), ''), 'MyTechZ');
begin
  select role into r from private.allowed_emails where email = lower(new.email);
  if r is null then raise exception 'This email is not allowed to access this CRM'; end if;

  select p.org_id into oid from public.profiles p
    join private.allowed_emails a on a.email = lower(p.email)
    order by (a.role = 'owner') desc, p.created_at limit 1;
  if oid is null then
    insert into public.organizations(name, slug)
      values (left(orgname, 120), lower(regexp_replace(left(orgname, 30), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6))
      returning id into oid;
  end if;
  update public.invitations set accepted_at = now() where lower(email) = lower(new.email) and accepted_at is null;
  insert into public.profiles(id, org_id, full_name, email, role) values (new.id, oid, left(nm, 120), new.email, r);
  return new;
end $$;

-- Shows who has an account now and whether they still have access.
select u.email, p.org_id, p.role, (a.email is not null) as has_access
from auth.users u
left join public.profiles p on p.id = u.id
left join private.allowed_emails a on a.email = lower(u.email);
