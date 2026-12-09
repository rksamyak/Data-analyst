-- MyTechZ CRM — schema. Multi-tenant: every business row carries org_id.
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;

-- Enum order = privilege order (viewer < ... < owner), so `role >= 'manager'` works.
create type public.app_role      as enum ('viewer','rep','manager','admin','owner');
create type public.lead_status   as enum ('new','contacted','qualified','proposal','won','lost');
create type public.deal_stage    as enum ('prospecting','qualification','proposal','negotiation','won','lost');
create type public.task_status   as enum ('open','in_progress','done');
create type public.task_priority as enum ('low','medium','high');
create type public.task_type     as enum ('call','email','meeting','follow-up','demo');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 30),
  bio text check (char_length(bio) <= 1000),
  avatar_path text,
  role public.app_role not null default 'rep',
  status text not null default 'active' check (status in ('active','away','inactive')),
  prefs jsonb not null default '{"email":true,"push":true,"digest":false}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id)            -- target for composite tenant-safe FKs
);
create index on public.profiles (org_id);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  lead_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  unique (org_id, name),
  foreign key (lead_id, org_id) references public.profiles(id, org_id) on delete set null (lead_id)
);

create table public.team_members (
  team_id uuid not null,
  user_id uuid not null,
  org_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id),
  foreign key (team_id, org_id) references public.teams(id, org_id) on delete cascade,
  foreign key (user_id, org_id) references public.profiles(id, org_id) on delete cascade
);
create index on public.team_members (user_id);
create index on public.team_members (org_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.app_role not null default 'rep',
  token uuid not null unique default gen_random_uuid(),
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index on public.invitations (org_id);
create unique index on public.invitations (org_id, lower(email)) where accepted_at is null;

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  industry text, website text, city text,
  size text check (size in ('1-10','11-50','51-200','201-500','500+')),
  annual_revenue numeric(14,2) check (annual_revenue >= 0),
  owner_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (owner_id, org_id) references public.profiles(id, org_id) on delete set null (owner_id)
);
create index on public.companies (org_id, name);
create index on public.companies (owner_id);
create index companies_name_trgm on public.companies using gin (name extensions.gin_trgm_ops);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid,
  full_name text not null check (char_length(full_name) between 1 and 200),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text, job_title text,
  owner_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (company_id, org_id) references public.companies(id, org_id) on delete set null (company_id),
  foreign key (owner_id, org_id) references public.profiles(id, org_id) on delete set null (owner_id)
);
create index on public.contacts (org_id, full_name);
create index on public.contacts (company_id);
create index on public.contacts (owner_id);
create index contacts_name_trgm on public.contacts using gin (full_name extensions.gin_trgm_ops);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 200),
  company_name text,
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  status public.lead_status not null default 'new',
  source text,
  est_value numeric(14,2) check (est_value >= 0),
  notes text check (char_length(notes) <= 5000),
  owner_id uuid,
  converted_contact_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (owner_id, org_id) references public.profiles(id, org_id) on delete set null (owner_id),
  foreign key (converted_contact_id, org_id) references public.contacts(id, org_id) on delete set null (converted_contact_id)
);
create index on public.leads (org_id, status);
create index on public.leads (org_id, created_at desc);
create index on public.leads (owner_id);
create index leads_name_trgm on public.leads using gin (full_name extensions.gin_trgm_ops);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  company_id uuid,
  contact_id uuid,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  stage public.deal_stage not null default 'prospecting',
  probability smallint not null default 10 check (probability between 0 and 100),
  close_date date,
  closed_at timestamptz,
  owner_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (company_id, org_id) references public.companies(id, org_id) on delete set null (company_id),
  foreign key (contact_id, org_id) references public.contacts(id, org_id) on delete set null (contact_id),
  foreign key (owner_id, org_id) references public.profiles(id, org_id) on delete set null (owner_id)
);
create index on public.deals (org_id, stage);
create index on public.deals (company_id);
create index on public.deals (owner_id);
create index on public.deals (org_id, close_date);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  type public.task_type not null default 'follow-up',
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'open',
  due_date date not null,
  completed_at timestamptz,
  notes text check (char_length(notes) <= 5000),
  assignee_id uuid,
  lead_id uuid, deal_id uuid, contact_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (assignee_id, org_id) references public.profiles(id, org_id) on delete set null (assignee_id),
  foreign key (lead_id, org_id) references public.leads(id, org_id) on delete cascade,
  foreign key (deal_id, org_id) references public.deals(id, org_id) on delete cascade,
  foreign key (contact_id, org_id) references public.contacts(id, org_id) on delete cascade
);
create index on public.tasks (org_id, due_date);
create index on public.tasks (assignee_id, status);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,                -- created | status_changed | note | ...
  entity_type text not null check (entity_type in ('lead','contact','company','deal','task')),
  entity_id uuid not null,           -- polymorphic, intentionally no FK (history outlives the row)
  summary text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.activities (org_id, entity_type, entity_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'info' check (kind in ('info','ok','warn','err')),
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
create index on public.notifications (user_id) where read_at is null;

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  entity_type text not null check (entity_type in ('lead','contact','company','deal','task')),
  entity_id uuid not null,
  storage_path text not null unique,   -- {org_id}/{entity_type}/{entity_id}/{uuid}-{file}
  file_name text not null,
  mime_type text,
  size_bytes bigint check (size_bytes between 0 and 10485760),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.attachments (org_id, entity_type, entity_id);
