-- Viewers may log donations and see ONLY their own; coordinators/admins see all.
-- Standalone: supersedes the earlier (unapplied) 0011 donation-insert change.
-- Adds logged_by (who captured the donation, defaults to the signed-in user),
-- opens INSERT to any signed-in user, and broadens SELECT so a user sees their
-- own rows. UPDATE/DELETE stay admin-only (per 0001).

alter table public.donations
  add column if not exists logged_by uuid default auth.uid() references auth.users (id);

-- I got the code structure from Supabase Docs - Row Level Security
-- Link to website: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A
drop policy if exists donations_insert on public.donations;
create policy donations_insert on public.donations
  for insert to authenticated
  with check (logged_by = auth.uid());

drop policy if exists donations_select on public.donations;
create policy donations_select on public.donations
  for select to authenticated
  using (
    public.current_user_role() = any (array['admin', 'coordinator'])
    or logged_by = auth.uid()
  );