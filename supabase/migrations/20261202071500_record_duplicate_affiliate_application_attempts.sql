begin;

create table if not exists public.affiliate_program_duplicate_application_attempts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  email text not null,
  phone text not null check (length(trim(phone)) between 3 and 40),
  location text,
  duplicate_of uuid not null references public.affiliate_program_applications(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists affiliate_program_duplicate_attempts_duplicate_of_idx
  on public.affiliate_program_duplicate_application_attempts(duplicate_of, created_at desc);

create or replace function private.link_duplicate_affiliate_application_attempt()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  new.email := lower(btrim(new.email));
  if new.email is null or new.email = '' then
    raise exception 'An email address is required for a duplicate application attempt.';
  end if;

  select a.id into new.duplicate_of
  from public.affiliate_program_applications a
  where lower(btrim(a.email)) = new.email
    and a.is_duplicate = false
  order by a.created_at asc, a.id asc
  limit 1;

  if new.duplicate_of is null then
    raise exception 'A duplicate application attempt must match an existing application email.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists affiliate_program_link_duplicate_attempt
  on public.affiliate_program_duplicate_application_attempts;

create trigger affiliate_program_link_duplicate_attempt
before insert on public.affiliate_program_duplicate_application_attempts
for each row
execute function private.link_duplicate_affiliate_application_attempt();

alter table public.affiliate_program_duplicate_application_attempts enable row level security;

revoke all on public.affiliate_program_duplicate_application_attempts from public, anon, authenticated;
grant insert (full_name, email, phone, location)
  on public.affiliate_program_duplicate_application_attempts to anon, authenticated;
grant select on public.affiliate_program_duplicate_application_attempts to authenticated;

drop policy if exists affiliate_program_duplicate_attempts_public_insert
  on public.affiliate_program_duplicate_application_attempts;
create policy affiliate_program_duplicate_attempts_public_insert
  on public.affiliate_program_duplicate_application_attempts
  for insert to anon, authenticated
  with check (duplicate_of is not null);

drop policy if exists affiliate_program_duplicate_attempts_owner_read
  on public.affiliate_program_duplicate_application_attempts;
create policy affiliate_program_duplicate_attempts_owner_read
  on public.affiliate_program_duplicate_application_attempts
  for select to authenticated
  using (
    exists (
      select 1
      from public.admin_profiles a
      where a.user_id = auth.uid()
        and a.role = 'owner'
        and a.is_active = true
    )
  );

revoke all on function private.link_duplicate_affiliate_application_attempt() from public, anon, authenticated;

commit;
