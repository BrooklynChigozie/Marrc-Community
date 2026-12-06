-- Migration 0004 — evidence integrity for the MARRC platform.
-- Not implimented at this stage just framing and wiring for final part
-- Adds: a file-hash and legal-hold column on documents, an append-only
-- audit / chain-of-custody log across the domain tables, and a delete guard
-- that enforces legal hold. Additive only — does not touch 0001-0003.

-- 1. New columns on documents ------------------------------------------------

alter table public.documents
  add column sha256     text,
  add column legal_hold boolean not null default false;

-- 2. Append-only audit / chain-of-custody log --------------------------------

create table public.audit_log (
  id         bigint generated always as identity primary key,
  table_name text not null,
  record_id  uuid not null,
  action     text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  actor      uuid default auth.uid(),
  actor_role text default public.current_user_role(),
  changed_at timestamptz not null default now(),
  old_row    jsonb,
  new_row    jsonb
);

alter table public.audit_log enable row level security;

-- Admins may read the log. No insert/update/delete policy exists, so from the
-- app it is append-only: only the definer trigger below can write, and no one
-- can edit or remove entries.
create policy audit_log_admin_select on public.audit_log
  for select to authenticated
  using (public.current_user_role() = 'admin');

-- 3. Audit trigger — one function, reused by each audited table --------------

create function public.log_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected uuid;
begin
  affected := case tg_op when 'DELETE' then old.id else new.id end;

  insert into public.audit_log (table_name, record_id, action, old_row, new_row)
  values (
    tg_table_name,
    affected,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );

  return null; -- AFTER trigger: return value is ignored
end;
$$;

create trigger audit_documents
after insert or update or delete on public.documents
for each row execute function public.log_audit();

create trigger audit_donations
after insert or update or delete on public.donations
for each row execute function public.log_audit();

create trigger audit_contacts
after insert or update or delete on public.contacts
for each row execute function public.log_audit();

-- 4. Legal hold blocks deletion of evidence (applies to everyone) ------------

create function public.block_delete_on_legal_hold()
returns trigger
language plpgsql
as $$
begin
  if old.legal_hold then
    raise exception 'Document % is under legal hold and cannot be deleted', old.id;
  end if;
  return old;
end;
$$;

create trigger documents_legal_hold_guard
before delete on public.documents
for each row execute function public.block_delete_on_legal_hold();