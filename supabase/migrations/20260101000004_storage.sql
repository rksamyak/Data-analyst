-- Private buckets. Path convention enforced by policies:
--   avatars/{org_id}/{user_id}/avatar.ext
--   attachments/{org_id}/{entity_type}/{entity_id}/{file}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars','avatars',false, 2097152, array['image/jpeg','image/png','image/webp']),
  ('attachments','attachments',false, 10485760, null)
on conflict (id) do nothing;

create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select private.auth_org_id())::text);
create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select private.auth_org_id())::text
              and (storage.foldername(name))[2] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text
         and (storage.foldername(name))[1] = (select private.auth_org_id())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text
         and (storage.foldername(name))[1] = (select private.auth_org_id())::text);

create policy attach_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.auth_org_id())::text);
create policy attach_write on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.auth_org_id())::text and private.has_role('rep'));
create policy attach_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.auth_org_id())::text
         and (owner_id = auth.uid()::text or private.has_role('manager')));
