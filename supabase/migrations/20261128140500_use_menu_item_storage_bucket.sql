alter table public.menu_items
  add column if not exists images text[] not null default '{}'::text[];

alter table public.menu_items
  add column if not exists note text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'menu_items_images_max_three_check'
      and conrelid = 'public.menu_items'::regclass
  ) then
    alter table public.menu_items
      add constraint menu_items_images_max_three_check
      check (cardinality(images) <= 3);
  end if;
end;
$$;

grant insert (images), update (images)
  on public.menu_items to authenticated;

grant insert (note), update (note)
  on public.menu_items to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'menu-item',
  'menu-item',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Active staff upload product images" on storage.objects;
create policy "Active staff upload product images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'menu-item'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_staff()
  );

drop policy if exists "Active staff remove own product images" on storage.objects;
create policy "Active staff remove own product images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'menu-item'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_staff()
  );

drop policy if exists "Active admins remove product images" on storage.objects;
create policy "Active admins remove product images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'menu-item'
    and public.is_active_staff_admin()
  );
