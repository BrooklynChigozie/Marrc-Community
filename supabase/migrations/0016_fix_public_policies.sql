drop policy if exists evidence_delete on storage.objects;
drop policy if exists evidence_update on storage.objects;

create policy evidence_delete on storage.objects
  for delete using (
    bucket_id = 'evidence'
    and public.current_user_role() = 'admin'
  );

create policy evidence_update on storage.objects
  for update using (
    bucket_id = 'evidence'
    and public.current_user_role() = any (array['admin', 'coordinator'])
  )
  with check (
    bucket_id = 'evidence'
    and public.current_user_role() = any (array['admin', 'coordinator'])
  );

drop policy if exists receipt_details_delete on public.donation_receipt_details;
drop policy if exists receipt_details_update on public.donation_receipt_details;

create policy receipt_details_delete on public.donation_receipt_details
  for delete using (public.current_user_role() = 'admin');

create policy receipt_details_update on public.donation_receipt_details
  for update using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
