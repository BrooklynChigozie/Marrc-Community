create function public.evidence_object_on_hold(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.documents
    where storage_path = object_name and legal_hold
  );
$$;

create function public.evidence_object_linked(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.documents
    where storage_path = object_name
  );
$$;

-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from Supabase Docs - Storage Access Control
-- Link to website: https://supabase.com/docs/guides/storage/security/access-control
-- Author name: N/A
-- Link to author profile: N/A
create policy evidence_legal_hold_delete_guard on storage.objects
  as restrictive
  for delete
  using (bucket_id <> 'evidence' or not public.evidence_object_on_hold(name));

create policy evidence_no_overwrite_guard on storage.objects
  as restrictive
  for update
  using (bucket_id <> 'evidence' or not public.evidence_object_linked(name));
