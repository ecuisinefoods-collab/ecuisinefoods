-- Keep private affiliate receipt storage, but accept all image formats used by phone screenshots (including HEIC/HEIF).
-- The application continues to enforce a 10 MB limit and only allows image or PDF evidence.
update storage.buckets
set allowed_mime_types = null,
    file_size_limit = 10485760,
    public = false
where id = 'affiliate-sale-evidence';