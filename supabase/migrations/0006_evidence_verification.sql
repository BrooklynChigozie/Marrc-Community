alter table public.documents
  add column server_sha256 text,
  add column integrity_status text not null default 'pending'
    check (integrity_status in ('pending', 'verified', 'rejected')),
  add column verified_at timestamptz;

-- I got the code structure from PostgreSQL Documentation - Trigger Functions (PL/pgSQL)
-- Link to website: https://www.postgresql.org/docs/current/plpgsql-trigger.html
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from Supabase Docs - Postgres Roles
-- Link to website: https://supabase.com/docs/guides/database/postgres/roles
-- Author name: N/A
-- Link to author profile: N/A
create function public.guard_document_integrity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.server_sha256 := null;
    new.integrity_status := 'pending';
    new.verified_at := null;
    return new;
  end if;

  if new.sha256 is distinct from old.sha256
     or new.storage_path is distinct from old.storage_path
     or new.server_sha256 is distinct from old.server_sha256
     or new.integrity_status is distinct from old.integrity_status
     or new.verified_at is distinct from old.verified_at then
    raise exception 'Evidence fingerprint fields on document % cannot be changed from the app', old.id;
  end if;

  return new;
end;
$$;

create trigger documents_integrity_guard
before insert or update on public.documents
for each row execute function public.guard_document_integrity();
