begin;

alter table public.affiliate_program_applications
  add column if not exists is_duplicate boolean not null default false,
  add column if not exists duplicate_of uuid references public.affiliate_program_applications(id) on delete set null,
  add column if not exists duplicate_detected_at timestamptz;

-- Preserve an existing affiliate membership when resolving historical duplicates.
-- Otherwise, the earliest submission remains the canonical application.
with ranked as (
  select
    a.id,
    first_value(a.id) over (
      partition by lower(btrim(a.email))
      order by (m.application_id is not null) desc, a.created_at asc, a.id asc
    ) as canonical_id,
    row_number() over (
      partition by lower(btrim(a.email))
      order by (m.application_id is not null) desc, a.created_at asc, a.id asc
    ) as position
  from public.affiliate_program_applications a
  left join (
    select distinct application_id
    from public.affiliate_program_members
    where application_id is not null
  ) m on m.application_id = a.id
)
update public.affiliate_program_applications a
set
  is_duplicate = ranked.position > 1,
  duplicate_of = case when ranked.position > 1 then ranked.canonical_id else null end,
  duplicate_detected_at = case when ranked.position > 1 then a.created_at else null end
from ranked
where ranked.id = a.id;

create index if not exists affiliate_program_applications_duplicate_of_idx
  on public.affiliate_program_applications(duplicate_of)
  where is_duplicate = true;

-- Keep public submissions case-insensitive and whitespace-insensitive.
create or replace function private.normalize_affiliate_program_application_email()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.email := lower(btrim(new.email));
  if new.email is null or new.email = '' then
    raise exception 'An email address is required for an affiliate application.';
  end if;
  return new;
end;
$$;

drop trigger if exists affiliate_program_applications_normalize_email
  on public.affiliate_program_applications;

create trigger affiliate_program_applications_normalize_email
before insert or update of email on public.affiliate_program_applications
for each row
execute function private.normalize_affiliate_program_application_email();

-- A later submission with the same normalized email is rejected by Postgres.
-- Historical duplicates remain available as flagged audit records.
create unique index if not exists affiliate_program_applications_one_nonduplicate_email_uidx
  on public.affiliate_program_applications (lower(btrim(email)))
  where is_duplicate = false;

revoke all on function private.normalize_affiliate_program_application_email() from public, anon, authenticated;

commit;
