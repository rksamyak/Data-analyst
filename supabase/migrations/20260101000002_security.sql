-- Helpers (SECURITY DEFINER so they can read profiles without recursing into its RLS).
-- They live in `private`, which PostgREST does not expose.
create or replace function private.auth_org_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = auth.uid() and status <> 'inactive'
$$;
create or replace function private.has_role(min_role public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role >= min_role from public.profiles where id = auth.uid() and status <> 'inactive'), false)
$$;
grant usage on schema private to authenticated;
grant execute on function private.auth_org_id(), private.has_role(public.app_role) to authenticated;

-- No anonymous access to anything in public.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;

alter table public.organizations enable row level security;
alter table public.profiles      enable row level security;
alter table public.teams         enable row level security;
alter table public.team_members  enable row level security;
alter table public.invitations   enable row level security;
alter table public.activities    enable row level security;
alter table public.notifications enable row level security;
alter table public.attachments   enable row level security;

-- organizations
create policy org_select on public.organizations for select to authenticated using (id = (select private.auth_org_id()));
create policy org_update on public.organizations for update to authenticated
  using (id = (select private.auth_org_id()) and private.has_role('admin'))
  with check (id = (select private.auth_org_id()));

-- profiles (role / org changes are further guarded by a trigger)
create policy prof_select on public.profiles for select to authenticated using (org_id = (select private.auth_org_id()));
create policy prof_update on public.profiles for update to authenticated
  using (org_id = (select private.auth_org_id()) and (id = auth.uid() or private.has_role('admin')))
  with check (org_id = (select private.auth_org_id()));

-- teams
create policy teams_select on public.teams for select to authenticated using (org_id = (select private.auth_org_id()));
create policy teams_write  on public.teams for all to authenticated
  using (org_id = (select private.auth_org_id()) and private.has_role('manager'))
  with check (org_id = (select private.auth_org_id()) and private.has_role('manager'));
create policy tm_select on public.team_members for select to authenticated using (org_id = (select private.auth_org_id()));
create policy tm_write  on public.team_members for all to authenticated
  using (org_id = (select private.auth_org_id()) and private.has_role('manager'))
  with check (org_id = (select private.auth_org_id()) and private.has_role('manager'));

-- invitations: admins only; only an owner can invite another owner
create policy inv_all on public.invitations for all to authenticated
  using (org_id = (select private.auth_org_id()) and private.has_role('admin'))
  with check (org_id = (select private.auth_org_id()) and private.has_role('admin')
              and (role <> 'owner' or private.has_role('owner')));

-- CRM tables: same policy shape, different "my record" column
do $$
declare t text; oc text;
begin
  for t, oc in select * from (values ('companies','owner_id'),('contacts','owner_id'),('leads','owner_id'),
                                     ('deals','owner_id'),('tasks','assignee_id')) v(t, oc) loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %1$s_select on public.%1$I for select to authenticated
      using (org_id = (select private.auth_org_id()))$p$, t);
    execute format($p$create policy %1$s_insert on public.%1$I for insert to authenticated
      with check (org_id = (select private.auth_org_id()) and private.has_role('rep'))$p$, t);
    -- managers+ edit anything in the org; reps only records they own or created
    execute format($p$create policy %1$s_update on public.%1$I for update to authenticated
      using (org_id = (select private.auth_org_id()) and (private.has_role('manager')
             or (private.has_role('rep') and (%2$I = auth.uid() or created_by = auth.uid()))))
      with check (org_id = (select private.auth_org_id()))$p$, t, oc);
    execute format($p$create policy %1$s_delete on public.%1$I for delete to authenticated
      using (org_id = (select private.auth_org_id()) and (private.has_role('manager')
             or (private.has_role('rep') and (%2$I = auth.uid() or created_by = auth.uid()))))$p$, t, oc);
  end loop;
end $$;

-- activities: append-only
create policy act_select on public.activities for select to authenticated using (org_id = (select private.auth_org_id()));
create policy act_insert on public.activities for insert to authenticated
  with check (org_id = (select private.auth_org_id()) and actor_id = auth.uid() and private.has_role('rep'));

-- notifications: private to the recipient; rows are created by triggers only
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());
revoke update on public.notifications from authenticated;
grant  update (read_at) on public.notifications to authenticated;
revoke insert on public.notifications from authenticated;

-- attachment metadata
create policy att_select on public.attachments for select to authenticated using (org_id = (select private.auth_org_id()));
create policy att_insert on public.attachments for insert to authenticated
  with check (org_id = (select private.auth_org_id()) and private.has_role('rep') and uploaded_by = auth.uid());
create policy att_delete on public.attachments for delete to authenticated
  using (org_id = (select private.auth_org_id()) and (uploaded_by = auth.uid() or private.has_role('manager')));

-- organizations are created only by the signup trigger
revoke insert, delete on public.organizations from authenticated;
-- profiles are created by the signup trigger, removed by auth.users cascade
revoke insert, delete on public.profiles from authenticated;
