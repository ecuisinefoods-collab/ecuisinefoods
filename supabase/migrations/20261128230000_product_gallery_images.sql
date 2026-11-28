-- Add an ordered product image gallery while keeping image_url as the catalogue cover image.
begin;

alter table public.products
  add column if not exists gallery_images jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_gallery_images_array'
  ) then
    alter table public.products
      add constraint products_gallery_images_array
      check (jsonb_typeof(gallery_images) = 'array');
  end if;
end;
$$;

comment on column public.products.gallery_images is
  'Ordered additional product gallery images. The primary catalogue cover remains in image_url. Each entry stores id, url, storage_path and alt_text.';

-- Product image removal should follow the same owner/store-manager permission
-- as product image uploads and product edits. Other managed buckets remain owner-only.
drop policy if exists owner_only_delete_managed_storage on storage.objects;

create policy owner_only_delete_managed_storage
  on storage.objects
  as restrictive
  for delete
  to authenticated
  using (
    bucket_id <> all (array['promotion-media'::text, 'product-images'::text, 'assistant-knowledge'::text])
    or (
      bucket_id = 'product-images'
      and (select private.has_admin_role(array['owner'::text, 'store_manager'::text]))
    )
    or (select private.has_admin_role(array['owner'::text]))
  );

commit;
