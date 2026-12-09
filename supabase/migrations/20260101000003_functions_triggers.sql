create or replace function private.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Stamp tenant + author server-side so clients can never choose org_id.
-- arg0 = owner column to default to the caller ('' for none).
create or replace function private.before_insert_defaults() returns trigger
language plpgsql set search_path = '' as $$
declare uid uuid := auth.uid(); oc text := nullif(tg_argv[0], ''); patch jsonb;
begin
  if uid is not null then
    patch := jsonb_build_object('org_id', private.auth_org_id(), 'created_by', uid,
                                'invited_by', uid, 'uploaded_by', uid, 'actor_id', uid);
    if oc is not null and (to_jsonb(new) ->> oc) is null then
      patch := patch || jsonb_build_object(oc, uid);
    end if;
    new := jsonb_populate_record(new, patch);   -- keys the table lacks are ignored
  end if;
  return new;
end $$;

-- Block role escalation and tenant hopping on profiles.
create or replace function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;                 -- service role / dashboard
  if new.org_id is distinct from old.org_id then raise exception 'org_id is immutable' using errcode = '42501'; end if;
  if new.id <> old.id then raise exception 'id is immutable' using errcode = '42501'; end if;
  if new.role is distinct from old.role then
    if new.id = auth.uid() then raise exception 'You cannot change your own role' using errcode = '42501'; end if;
    if not private.has_role('admin') then raise exception 'Only admins can change roles' using errcode = '42501'; end if;
    if (new.role = 'owner' or old.role = 'owner') and not private.has_role('owner') then
      raise exception 'Only owners can grant or revoke ownership' using errcode = '42501'; end if;
  end if;
  if new.status is distinct from old.status and new.id <> auth.uid() and not private.has_role('admin') then
    raise exception 'Only admins can change another user''s status' using errcode = '42501'; end if;
  if new.email is distinct from old.email then raise exception 'Email is managed by auth' using errcode = '42501'; end if;
  return new;
end $$;

-- Signup: join via invitation token, or create a brand-new organization (caller = owner).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare meta jsonb := coalesce(new.raw_user_meta_data, '{}');
        inv public.invitations; oid uuid; r public.app_role;
        nm text := coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1));
        orgname text := coalesce(nullif(trim(meta ->> 'org_name'), ''), nm || '''s workspace');
begin
  if meta ? 'invite_token' then
    select * into inv from public.invitations
     where token = (meta ->> 'invite_token')::uuid and lower(email) = lower(new.email)
       and accepted_at is null and expires_at > now() for update;
    if not found then raise exception 'Invalid or expired invitation'; end if;
    oid := inv.org_id; r := inv.role;
    update public.invitations set accepted_at = now() where id = inv.id;
  else
    insert into public.organizations(name, slug)
      values (left(orgname, 120), lower(regexp_replace(left(orgname, 30), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6))
      returning id into oid;
    r := 'owner';
  end if;
  insert into public.profiles(id, org_id, full_name, email, role) values (new.id, oid, left(nm, 120), new.email, r);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- Deal / task lifecycle fields.
create or replace function private.deal_lifecycle() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    if new.stage = 'won' then new.probability := 100; new.closed_at := now();
    elsif new.stage = 'lost' then new.probability := 0; new.closed_at := now();
    else new.closed_at := null; end if;
  end if;
  return new;
end $$;
create or replace function private.task_lifecycle() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' then new.completed_at := coalesce(new.completed_at, now()); else new.completed_at := null; end if;
  return new;
end $$;

-- Activity log + assignment notifications (generic across leads/deals/tasks).
-- args: entity label, owner column, status column, title column
create or replace function private.track_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare jn jsonb := to_jsonb(new); jo jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
        label text := tg_argv[0]; oc text := tg_argv[1]; sc text := tg_argv[2];
        title text := coalesce(jn ->> tg_argv[3], ''); actor uuid := auth.uid(); newowner uuid := (jn ->> oc)::uuid;
begin
  if tg_op = 'INSERT' then
    insert into public.activities(org_id, actor_id, type, entity_type, entity_id, summary)
      values (new.org_id, actor, 'created', label, new.id, 'Created ' || label || ' "' || title || '"');
  elsif jn ->> sc is distinct from jo ->> sc then
    insert into public.activities(org_id, actor_id, type, entity_type, entity_id, summary, metadata)
      values (new.org_id, actor, 'status_changed', label, new.id,
              initcap(label) || ' "' || title || '" moved ' || (jo ->> sc) || ' → ' || (jn ->> sc),
              jsonb_build_object('from', jo ->> sc, 'to', jn ->> sc));
    if label = 'deal' and jn ->> sc = 'won' and newowner is not null and newowner is distinct from actor then
      insert into public.notifications(org_id, user_id, kind, title, body, link)
        values (new.org_id, newowner, 'ok', 'Deal won', '"' || title || '" was marked as won', '#/deals');
    end if;
  end if;
  if newowner is not null and newowner is distinct from actor
     and (tg_op = 'INSERT' or jn ->> oc is distinct from jo ->> oc) then
    insert into public.notifications(org_id, user_id, kind, title, body, link)
      values (new.org_id, newowner, 'info', initcap(label) || ' assigned to you', '"' || title || '"', '#/' || label || 's');
  end if;
  return null;
end $$;

-- Wire everything up.
do $$
declare r record;
begin
  for r in select * from (values ('organizations'),('profiles'),('teams'),('companies'),('contacts'),('leads'),('deals'),('tasks')) v(t) loop
    execute format('create trigger z_updated_at before update on public.%I for each row execute function private.set_updated_at()', r.t);
  end loop;
  for r in select * from (values ('companies','owner_id'),('contacts','owner_id'),('leads','owner_id'),('deals','owner_id'),
                                 ('tasks','assignee_id'),('teams',''),('team_members',''),('invitations',''),
                                 ('activities',''),('attachments','')) v(t, oc) loop
    execute format('create trigger a_defaults before insert on public.%I for each row execute function private.before_insert_defaults(%L)', r.t, r.oc);
  end loop;
end $$;
create trigger guard_profile before update on public.profiles for each row execute function private.guard_profile_update();
create trigger deal_lifecycle before insert or update on public.deals for each row execute function private.deal_lifecycle();
create trigger task_lifecycle before insert or update on public.tasks for each row execute function private.task_lifecycle();
create trigger track_leads after insert or update on public.leads for each row execute function private.track_changes('lead','owner_id','status','full_name');
create trigger track_deals after insert or update on public.deals for each row execute function private.track_changes('deal','owner_id','stage','title');
create trigger track_tasks after insert or update on public.tasks for each row execute function private.track_changes('task','assignee_id','status','title');

-- RPC: dashboard numbers in one round-trip (SECURITY INVOKER → RLS still applies).
create or replace function public.dashboard_stats() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total_leads',   (select count(*) from public.leads),
    'open_pipeline', (select coalesce(sum(amount),0) from public.deals where stage not in ('won','lost')),
    'won_revenue',   (select coalesce(sum(amount),0) from public.deals where stage = 'won'),
    'conversion_pct',(select case when count(*)=0 then 0 else round(100.0*count(*) filter (where status='won')/count(*)) end from public.leads),
    'leads_by_status',(select coalesce(jsonb_object_agg(status::text, c),'{}') from (select status, count(*) c from public.leads group by 1) s),
    'pipeline_by_stage',(select coalesce(jsonb_object_agg(stage::text, v),'{}') from (select stage, sum(amount) v from public.deals group by 1) s),
    'monthly_revenue',(select coalesce(jsonb_agg(jsonb_build_object('month', m, 'revenue', v) order by m),'[]')
        from (select to_char(date_trunc('month', closed_at),'YYYY-MM') m, sum(amount) v from public.deals
              where stage='won' and closed_at >= date_trunc('month', now()) - interval '5 months' group by 1) s));
$$;

-- RPC: convert a lead into contact (+company) atomically.
create or replace function public.convert_lead(p_lead_id uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare l public.leads; cid uuid; pid uuid;
begin
  select * into l from public.leads where id = p_lead_id for update;
  if not found then raise exception 'Lead not found' using errcode = 'P0002'; end if;
  if l.converted_contact_id is not null then return l.converted_contact_id; end if;
  if nullif(trim(l.company_name), '') is not null then
    select id into cid from public.companies where lower(name) = lower(trim(l.company_name)) limit 1;
    if cid is null then
      insert into public.companies(name, owner_id) values (trim(l.company_name), l.owner_id) returning id into cid;
    end if;
  end if;
  insert into public.contacts(full_name, email, phone, company_id, owner_id)
    values (l.full_name, l.email, l.phone, cid, l.owner_id) returning id into pid;
  update public.leads set status = 'won', converted_contact_id = pid where id = l.id;
  return pid;
end $$;
revoke execute on function public.dashboard_stats(), public.convert_lead(uuid) from public, anon;
grant  execute on function public.dashboard_stats(), public.convert_lead(uuid) to authenticated;
