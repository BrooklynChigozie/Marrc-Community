-- Community-member model for evidence: a member of the public submits evidence
-- of their own matter and sees/downloads ONLY their own documents; MARRC staff
-- (admin/coordinator) see and manage all. Mirrors the donations ownership model
-- (documents.submitted_by, like donations.logged_by).

alter table public.documents
  add column if not exists submitted_by uuid default auth.uid() references auth.users (id);

-- I got the code structure from Supabase Docs - Row Level Security
-- Link to website: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A

-- Table RLS: own rows for a member, all rows for staff.
drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents
  for select to authenticated
  using (
    public.current_user_role() = any (array['admin', 'coordinator'])
    or submitted_by = auth.uid()
  );

-- Any signed-in user may submit a document they own; submitted_by defaults to
-- them, and the check stops them claiming someone else as the owner.
drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents
  for insert to authenticated
  with check (submitted_by = auth.uid());

-- documents_update / documents_delete are left unchanged (admin; delete also
-- blocked by the legal-hold guard).

-- Storage: allow any signed-in user to upload into the evidence bucket (submit
-- their own evidence). The 0007 no-overwrite and legal-hold guards still apply.
drop policy if exists evidence_insert on storage.objects;
create policy evidence_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'evidence');

-- Read access to a stored file: staff always; the member who submitted the
-- linked document; or anyone with an approved, unexpired access request (0010).
-- I got the code structure from Supabase Docs - Storage Access Control
-- Link to website: https://supabase.com/docs/guides/storage/security/access-control
-- Author name: N/A
-- Link to author profile: N/A
create or replace function public.evidence_object_access_granted(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.current_user_role() = any (array['admin', 'coordinator'])
    or exists (
      select 1 from public.documents d
      where d.storage_path = object_name
        and d.submitted_by = auth.uid()
    )
    or exists (
      select 1
      from public.evidence_access_requests r
      join public.documents d on d.id = r.document_id
      where d.storage_path = object_name
        and r.requester = auth.uid()
        and r.status = 'approved'
        and (r.expires_at is null or r.expires_at > now())
    );
$$;