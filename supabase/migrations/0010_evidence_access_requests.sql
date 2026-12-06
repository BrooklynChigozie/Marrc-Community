-- Evidence access workflow: viewers can no longer download evidence files
-- directly. A viewer raises an access request for a specific document; an admin
-- or coordinator approves (time-limited) or denies. Only an approved, unexpired
-- request lets that viewer read the file. Admins/coordinators always have access.

create table public.evidence_access_requests (
  id          uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  requester   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  reason      text,
  decided_by  uuid references auth.users (id),
  decided_at  timestamptz,
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (document_id, requester)
);

alter table public.evidence_access_requests enable row level security;

-- I got the code structure from Supabase Docs - Row Level Security
-- Link to website: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A
create policy ear_insert on public.evidence_access_requests
  for insert to authenticated
  with check (requester = auth.uid());

create policy ear_select on public.evidence_access_requests
  for select to authenticated
  using (requester = auth.uid() or public.current_user_role() = any (array['admin', 'coordinator']));

create policy ear_update on public.evidence_access_requests
  for update to authenticated
  using (public.current_user_role() = any (array['admin', 'coordinator']))
  with check (public.current_user_role() = any (array['admin', 'coordinator']));

create policy ear_delete on public.evidence_access_requests
  for delete to authenticated
  using (public.current_user_role() = 'admin');

-- Server-stamped decision: the client only sets status; who/when/expiry are set
-- here, so the access window cannot be forged. Change '7 days' to retune it.
-- I got the code structure from PostgreSQL Documentation - Trigger Functions (PL/pgSQL)
-- Link to website: https://www.postgresql.org/docs/current/plpgsql-trigger.html
-- Author name: N/A
-- Link to author profile: N/A
create function public.stamp_access_decision()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'denied') then
    new.decided_by := auth.uid();
    new.decided_at := now();
    new.expires_at := case when new.status = 'approved' then now() + interval '7 days' end;
  end if;
  return new;
end;
$$;

create trigger evidence_access_decision
before update on public.evidence_access_requests
for each row execute function public.stamp_access_decision();

-- Access check used by the storage policy: admins/coordinators always; a viewer
-- only with an approved, unexpired request for that exact object.
-- I got the code structure from Supabase Docs - Storage Access Control
-- Link to website: https://supabase.com/docs/guides/storage/security/access-control
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE FUNCTION
-- Link to website: https://www.postgresql.org/docs/current/sql-createfunction.html
-- Author name: N/A
-- Link to author profile: N/A
create function public.evidence_object_access_granted(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.current_user_role() = any (array['admin', 'coordinator'])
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

-- Replace the old "any signed-in user can read" policy with the gated one.
drop policy if exists evidence_select on storage.objects;
create policy evidence_select on storage.objects
  for select to authenticated
  using (bucket_id = 'evidence' and public.evidence_object_access_granted(name));