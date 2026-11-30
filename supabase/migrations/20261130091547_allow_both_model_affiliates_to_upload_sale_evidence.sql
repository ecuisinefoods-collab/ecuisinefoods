-- Allow active affiliates with reseller capability to upload private sale evidence.
-- Affiliate model "both" includes reseller activity, so it must be covered by
-- the storage INSERT policy as well as the sale-submission RPC.

drop policy if exists affiliate_sale_evidence_upload_own on storage.objects;

create policy affiliate_sale_evidence_upload_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'affiliate-sale-evidence'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and exists (
    select 1
    from public.affiliate_program_members m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.affiliate_model in ('reseller', 'both')
  )
);
