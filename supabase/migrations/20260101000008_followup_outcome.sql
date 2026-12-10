-- Adds "Follow-up" as an answer for connected calls. Safe to run more than once.
alter table public.call_logs drop constraint if exists call_logs_check;
alter table public.call_logs add constraint call_logs_check
  check (case when connected then outcome in ('interested','not_interested','follow_up','other')
              else outcome in ('not_reachable','switched_off','ringing','disconnected','other') end);
-- Calls imported from the sheet as "Call back" or "Follow-ups" move to the new answer.
update public.call_logs set outcome = 'follow_up'
 where connected and outcome = 'other' and (message ilike 'call back%' or message ilike 'follow-up%');
select outcome, count(*) from public.call_logs where connected group by outcome order by outcome;
