-- PROPOSED, NOT YET APPLIED. No bucket exists in the project yet (checked the Storage tab
-- directly — empty). Run this in the SQL Editor to create it and lock it down the same way
-- documents already is: any signed-in user can read, admin/coordinator can upload, admin-only
-- delete. Private bucket (not public) since this is legal case evidence.

insert into storage.buckets (id, name, public)
values ('evidence', 'evidence', false);

create policy evidence_select on storage.objects
  for select using (bucket_id = 'evidence' and auth.uid() is not null);
create policy evidence_insert on storage.objects
  for insert with check (bucket_id = 'evidence' and public.current_user_role() = any (array['admin', 'coordinator']));
create policy evidence_update on storage.objects
  for update using (bucket_id = 'evidence' and public.current_user_role() = any (array['admin', 'coordinator']))
  with check (bucket_id = 'evidence' and public.current_user_role() = any (array['admin', 'coordinator']));
create policy evidence_delete on storage.objects
  for delete using (bucket_id = 'evidence' and public.current_user_role() = 'admin');
