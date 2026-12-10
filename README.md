# MyTechZ CRM

React 19 + TypeScript + Vite · TanStack Query · Zod · Supabase (Postgres, Auth, RLS, Storage, Realtime).

## Run
```bash
npm install
npm run dev          # demo mode: mock data in localStorage, no backend needed
npm run build        # typecheck + production build
```

## Connect Supabase
1. Create a Supabase project. Auth → Providers → Email: **enable "Confirm email"**.
2. `supabase link --project-ref <ref> && supabase db push` (applies `supabase/migrations/*`, in order).
3. `cp .env.example .env` and fill `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (anon/publishable key **only**; never the service-role key).
4. Optional: enable the `pg_cron` extension; migration 5 then schedules daily due-task reminders automatically.
5. `npm run dev`, sign up: the first user creates an organization and becomes its **owner**. Invite others from Team → Invite
   (single-use link `/login?invite=<token>`). Only listed addresses can be invited.

## Who can sign in
Only the addresses in `private.allowed_emails` (migration 6) can sign up or read data. To change them, run in the Supabase SQL Editor:
`insert into private.allowed_emails values ('person@example.com', 'rep');` or `delete from private.allowed_emails where email = '...';`

## Calls
The **Calls** page (migration 7) records up to three attempts per contact: connected or not, the answer, a message and the next follow-up time.

## Import and invites
Leads, Contacts, Companies, Deals and Tasks have **Import CSV** (500 rows per file). Invites give you a ready message to send from your own email app.

## Workflow (matches the product diagram)
Login → Dashboard → **Leads**: Capture → Assign → Track status → Follow-up (task, linked to the lead) → **Convert to customer**
(one RPC creates contact + company + optional deal) → Contacts / Companies / **Deals pipeline** → **Revenue tracking**.
Tasks & follow-ups → Notifications (assignment triggers, deal-won trigger, daily due/overdue reminders, realtime push). Reports & Analytics.

## Architecture
```
src/data/index.ts        the only seam: `repo` = supabaseRepo (if env set) or mockRepo (demo)
src/data/supabaseRepo.ts server-side search / filter / sort / pagination, RPCs, storage, realtime, error mapping
src/data/mockRepo.ts     same contract, localStorage (also enforces basic role rules)
src/lib/entities.ts      one schema per entity -> table columns, forms, validation (Zod), UI<->DB mapping
src/components/          EntityPage (table), EntityForm, EntityDetail (workflow, activity, files), Layout, charts
supabase/migrations/     schema, RLS, triggers/RPCs, storage policies, workflow functions
```
Security is enforced by the database (RLS + triggers), not the UI. UI role checks only hide buttons.
See `supabase/README.md` for the ER diagram and permission matrix.

## Known limits / next steps
- Lookups (team, companies, contacts for dropdowns) and board/report views load up to 1000 rows; add server-side search selects / SQL views if you outgrow that.
- Invitation emails aren't sent automatically (link is copied); add a Supabase Edge Function + Resend to email it.
- Not yet run against a live Supabase project (SQL verified on local Postgres 15 with stubbed Supabase schemas; UI verified end-to-end in demo mode).
