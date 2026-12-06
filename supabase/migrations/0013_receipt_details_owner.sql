-- Community-member model: a donor who logs their own donation may also request
-- their own Section 18A certificate and enter their own SARS details. Access to
-- receipt details is tied to donation ownership (donations.logged_by): the donor
-- who logged a donation may read/insert its receipt details; coordinators/admins
-- may for any donation. Editing/deleting receipt details stays admin-only (0009).

-- I got the code structure from Supabase Docs - Row Level Security
-- Link to website: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A
drop policy if exists receipt_details_select on public.donation_receipt_details;
create policy receipt_details_select on public.donation_receipt_details
  for select to authenticated
  using (
    public.current_user_role() = any (array['admin', 'coordinator'])
    or exists (
      select 1 from public.donations d
      where d.id = donation_receipt_details.donation_id
        and d.logged_by = auth.uid()
    )
  );

drop policy if exists receipt_details_insert on public.donation_receipt_details;
create policy receipt_details_insert on public.donation_receipt_details
  for insert to authenticated
  with check (
    public.current_user_role() = any (array['admin', 'coordinator'])
    or exists (
      select 1 from public.donations d
      where d.id = donation_receipt_details.donation_id
        and d.logged_by = auth.uid()
    )
  );