-- Workflow step "Convert to Customer": lead -> contact + company (+ optional deal) in one transaction.
drop function if exists public.convert_lead(uuid);
create or replace function public.convert_lead(p_lead_id uuid, p_deal_title text default null, p_deal_amount numeric default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare l public.leads; cid uuid; pid uuid; did uuid;
begin
  select * into l from public.leads where id = p_lead_id for update;
  if not found then raise exception 'Lead not found' using errcode = 'P0002'; end if;
  if l.converted_contact_id is not null then
    select company_id into cid from public.contacts where id = l.converted_contact_id;
    return jsonb_build_object('contact_id', l.converted_contact_id, 'company_id', cid, 'deal_id', null, 'already_converted', true);
  end if;
  if nullif(trim(l.company_name), '') is not null then
    select id into cid from public.companies where lower(name) = lower(trim(l.company_name)) limit 1;
    if cid is null then
      insert into public.companies(name, owner_id) values (trim(l.company_name), l.owner_id) returning id into cid;
    end if;
  end if;
  insert into public.contacts(full_name, email, phone, company_id, owner_id)
    values (l.full_name, l.email, l.phone, cid, l.owner_id) returning id into pid;
  if nullif(trim(p_deal_title), '') is not null then
    insert into public.deals(title, company_id, contact_id, amount, stage, probability, owner_id)
      values (trim(p_deal_title), cid, pid, coalesce(p_deal_amount, l.est_value, 0), 'qualification', 25, l.owner_id) returning id into did;
  end if;
  update public.leads set status = 'won', converted_contact_id = pid where id = l.id;
  insert into public.activities(org_id, actor_id, type, entity_type, entity_id, summary, metadata)
    values (l.org_id, auth.uid(), 'converted', 'lead', l.id, 'Converted "' || l.full_name || '" to a customer',
            jsonb_build_object('contact_id', pid, 'company_id', cid, 'deal_id', did));
  return jsonb_build_object('contact_id', pid, 'company_id', cid, 'deal_id', did, 'already_converted', false);
end $$;
revoke execute on function public.convert_lead(uuid, text, numeric) from public, anon;
grant  execute on function public.convert_lead(uuid, text, numeric) to authenticated;

-- Workflow "Tasks & Follow-ups -> Notifications": daily reminder for tasks due today or overdue.
create or replace function private.notify_due_tasks() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with due as (
    select t.* from public.tasks t
    where t.status <> 'done' and t.assignee_id is not null and t.due_date <= current_date
      and not exists (select 1 from public.notifications x
                      where x.user_id = t.assignee_id and x.link = '#/tasks?task=' || t.id and x.created_at::date = current_date)
  ), ins as (
    insert into public.notifications(org_id, user_id, kind, title, body, link)
    select org_id, assignee_id, case when due_date < current_date then 'err' else 'warn' end,
           case when due_date < current_date then 'Task overdue' else 'Task due today' end,
           '"' || title || '"', '#/tasks?task=' || id from due returning 1)
  select count(*) into n from ins;
  return n;
end $$;
revoke all on function private.notify_due_tasks() from public, anon, authenticated;

-- Schedule daily at 03:30 UTC when pg_cron is enabled (Dashboard -> Database -> Extensions).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('crm-due-task-reminders', '30 3 * * *', 'select private.notify_due_tasks()');
  end if;
end $$;

-- Realtime for in-app notifications (only when the Supabase publication exists).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
