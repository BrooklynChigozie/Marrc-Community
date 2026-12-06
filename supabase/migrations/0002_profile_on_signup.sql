-- PROPOSED, NOT YET APPLIED to the live project. Review before running.
--
-- Gap found: public.profiles has no row created automatically when someone signs up
-- (Login.tsx -> supabase.auth.signUp). Until a row exists, current_user_role() returns
-- null for that user, and every policy that checks it (donations, and insert/update/delete
-- on contacts/documents) silently denies them. This creates the missing row with the
-- least-privileged role so a new signup can at least read contacts/documents; an admin
-- still has to promote them to 'coordinator'/'admin' via profiles_admin_update.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  insert into public.profiles (id, role) values (new.id, 'viewer');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
