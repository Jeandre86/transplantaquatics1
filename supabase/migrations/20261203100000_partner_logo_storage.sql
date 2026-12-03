insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'partner-logos',
  'partner-logos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Partner logos are publicly viewable" on storage.objects;
create policy "Partner logos are publicly viewable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'partner-logos');

drop policy if exists "Partner managers can upload logos" on storage.objects;
create policy "Partner managers can upload logos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'partner-logos'
    and public.has_admin_permission('manage_articles')
  );

drop policy if exists "Partner managers can update logos" on storage.objects;
create policy "Partner managers can update logos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'partner-logos'
    and public.has_admin_permission('manage_articles')
  )
  with check (
    bucket_id = 'partner-logos'
    and public.has_admin_permission('manage_articles')
  );

drop policy if exists "Partner managers can delete logos" on storage.objects;
create policy "Partner managers can delete logos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'partner-logos'
    and public.has_admin_permission('manage_articles')
  );
