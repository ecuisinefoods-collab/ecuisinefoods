-- Accept common mobile screenshot/image formats while keeping the bucket private and capped at 10 MB.
update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/heic','image/heif','image/avif',
  'image/gif','image/bmp','image/tiff','application/pdf'
],
file_size_limit = 10485760,
public = false
where id = 'affiliate-sale-evidence';