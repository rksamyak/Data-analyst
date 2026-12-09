# MyTechZ CRM – Supabase backend

Migrations (run in order): `migrations/2026010100000{1..4}_*.sql`
1. `schema` – tables, enums, FKs, constraints, indexes
2. `security` – RLS policies, helper functions, grants
3. `functions_triggers` – signup, audit log, notifications, lifecycle, RPCs
4. `storage` – buckets + storage policies

Apply: `supabase link --project-ref <ref> && supabase db push`

## Relationships

```mermaid
erDiagram
  organizations ||--o{ profiles : has
  organizations ||--o{ teams : has
  teams ||--o{ team_members : has
  profiles ||--o{ team_members : joins
  organizations ||--o{ invitations : issues
  companies ||--o{ contacts : employs
  companies ||--o{ deals : has
  contacts ||--o{ deals : involved_in
  profiles ||--o{ leads : owns
  profiles ||--o{ deals : owns
  profiles ||--o{ tasks : assigned
  leads ||--o| contacts : converts_to
  leads ||--o{ tasks : has
  deals ||--o{ tasks : has
  profiles ||--o{ notifications : receives
  organizations ||--o{ activities : logs
  organizations ||--o{ attachments : stores
```

**Tenant safety:** every FK to another business table is *composite* `(x_id, org_id)`, so a row can never reference
a record from another organisation, even if RLS were misconfigured. `ON DELETE SET NULL (col)` nulls only the FK column.

## Roles (enum order = privilege order)

| Capability | viewer | rep | manager | admin | owner |
|---|---|---|---|---|---|
| Read all org data | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create leads/contacts/companies/deals/tasks | | ✓ | ✓ | ✓ | ✓ |
| Edit/delete own (owner/assignee/creator) | | ✓ | ✓ | ✓ | ✓ |
| Edit/delete anyone's records | | | ✓ | ✓ | ✓ |
| Manage teams | | | ✓ | ✓ | ✓ |
| Invite users, change roles, rename org | | | | ✓ | ✓ |
| Grant/revoke `owner` | | | | | ✓ |

Always: notifications are visible only to their recipient; activities are append-only; `org_id`, `created_by`, owner default
are stamped by a trigger (clients cannot choose their org); nobody can change their own role; `inactive` profiles lose all access.

## Signup flow
- `supabase.auth.signUp({email,password,options:{data:{full_name, org_name}}})` → trigger creates organization + profile (role `owner`).
- Invited user: `options.data.invite_token` (+ same email as invitation) → joins that org with the invited role. Admin creates the
  row in `invitations`, and sends the link `…/signup?token=<token>` (email via Resend/Edge Function).
- **Turn on "Confirm email"** in Auth settings.

## Test status
Applied to a clean Postgres 15 with stubbed `auth`/`storage` schemas and exercised: cross-tenant reads (0 rows),
forged `org_id` (overwritten), role escalation (blocked), invite token reuse (rejected), rep vs manager edit rights,
viewer writes (blocked), spoofed notifications (blocked), anon access (denied), `convert_lead`, `dashboard_stats`, deal-won lifecycle.
**Not yet run against a real Supabase project** (storage policies, `auth.users` trigger permissions) — run `supabase db push` on a
dev project first.

## API integration plan (supabase-js)
| UI action | Call |
|---|---|
| Sign in / up / out | `auth.signInWithPassword`, `auth.signUp`, `auth.signOut`; `auth.onAuthStateChange` guards routes |
| List with search/filter/sort/page | `from('leads').select('*, owner:profiles(full_name)',{count:'exact'}).ilike('full_name',`%q%`).eq('status',s).order(c).range(a,b)` |
| Create / update / delete | `.insert(row).select().single()`, `.update(patch).eq('id',id)`, `.delete().eq('id',id)` |
| Move deal | `.update({stage}).eq('id',id)` (trigger sets probability, closed_at, logs activity, notifies) |
| Convert lead | `rpc('convert_lead',{p_lead_id})` |
| Dashboard | `rpc('dashboard_stats')` |
| Notifications | `.update({read_at:new Date()})`; realtime: `channel('n').on('postgres_changes',{event:'INSERT',table:'notifications',filter:`user_id=eq.${uid}`},cb)` |
| Avatar | `storage.from('avatars').upload(`${org}/${uid}/avatar.png`,file,{upsert:true})`, show via `createSignedUrl` |
| Attachment | upload to `attachments/{org}/{type}/{id}/{uuid}-{name}` then insert into `attachments` |

Frontend rules: ship only the **anon/publishable key** (`SUPABASE_URL`, `SUPABASE_ANON_KEY`); never the service-role key.
Map PostgREST errors to messages: `42501`/RLS → "no permission", `23505` → duplicate, `23514`/`23502` → validation, `P0002` → not found.
Enum values are lowercase snake_case in the DB (`in_progress`); convert to labels in the UI.
The prototype's `api` object (`list/get/create/update/remove/me`) is the seam: re-implement it with the calls above.
