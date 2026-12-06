-- Reconstructed from the live Supabase project (dashboard SQL Editor) on 2026-09-26.
-- No migration file existed in git before this; the schema below was already applied
-- directly against production. This file brings it under version control as-is.
-- It has NOT been re-run against the project.

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text,
  organisation text,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  matter_reference text,
  created_at timestamptz not null default now()
);

create table public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text not null,
  amount numeric not null,
  method text,
  campaign text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role = any (array['admin', 'coordinator', 'viewer'])),
  created_at timestamptz not null default now()
);

alter table public.contacts enable row level security;
alter table public.documents enable row level security;
alter table public.donations enable row level security;
alter table public.profiles enable row level security;

create function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = 'public'
as $$
  select role from public.profiles where id = auth.uid();
$$;

create policy contacts_select on public.contacts
  for select using (auth.uid() is not null);
create policy contacts_insert on public.contacts
  for insert with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy contacts_update on public.contacts
  for update using (public.current_user_role() = any (array['admin', 'coordinator']))
  with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy contacts_delete on public.contacts
  for delete using (public.current_user_role() = 'admin');

create policy documents_select on public.documents
  for select using (auth.uid() is not null);
create policy documents_insert on public.documents
  for insert with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy documents_update on public.documents
  for update using (public.current_user_role() = any (array['admin', 'coordinator']))
  with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy documents_delete on public.documents
  for delete using (public.current_user_role() = 'admin');

create policy donations_select on public.donations
  for select using (public.current_user_role() = any (array['admin', 'coordinator']));
create policy donations_insert on public.donations
  for insert with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy donations_update on public.donations
  for update using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
create policy donations_delete on public.donations
  for delete using (public.current_user_role() = 'admin');

create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.current_user_role() = 'admin');
create policy profiles_admin_update on public.profiles
  for update using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
