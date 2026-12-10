-- Call follow-ups: up to three call attempts per contact. Run after migration 6. Safe to run more than once.
create table if not exists public.call_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default private.auth_org_id() references public.organizations(id) on delete cascade,
  contact_id uuid not null,
  attempt smallint not null check (attempt between 1 and 3),
  connected boolean not null,
  outcome text not null,
  message text check (char_length(message) <= 2000),
  follow_up_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contact_id, attempt),
  foreign key (contact_id, org_id) references public.contacts(id, org_id) on delete cascade,
  check (case when connected then outcome in ('interested','not_interested','other')
              else outcome in ('not_reachable','switched_off','ringing','disconnected','other') end),
  check (outcome <> 'other' or nullif(trim(message), '') is not null)
);
create index if not exists call_logs_org_idx on public.call_logs (org_id);
drop trigger if exists z_updated_at on public.call_logs;
create trigger z_updated_at before update on public.call_logs for each row execute function private.set_updated_at();

revoke all on public.call_logs from anon;
grant select, insert, update, delete on public.call_logs to authenticated;
alter table public.call_logs enable row level security;
drop policy if exists call_select on public.call_logs;
create policy call_select on public.call_logs for select to authenticated using (org_id = (select private.auth_org_id()));
drop policy if exists call_insert on public.call_logs;
create policy call_insert on public.call_logs for insert to authenticated
  with check (org_id = (select private.auth_org_id()) and private.has_role('rep'));
drop policy if exists call_update on public.call_logs;
create policy call_update on public.call_logs for update to authenticated
  using (org_id = (select private.auth_org_id()) and private.has_role('rep'))
  with check (org_id = (select private.auth_org_id()));
drop policy if exists call_delete on public.call_logs;
create policy call_delete on public.call_logs for delete to authenticated
  using (org_id = (select private.auth_org_id()) and (created_by = auth.uid() or private.has_role('manager')));
drop policy if exists allowlist_only on public.call_logs;
create policy allowlist_only on public.call_logs as restrictive for all to authenticated
  using ((select private.is_allowed())) with check ((select private.is_allowed()));
