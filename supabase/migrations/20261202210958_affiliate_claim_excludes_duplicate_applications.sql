create or replace function private.claim_ecuisine_affiliate_application()
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_email text;
  confirmed_at timestamptz;
  claimed_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before linking your affiliate application.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(auth.uid()::text));

  select lower(email), email_confirmed_at
    into current_email, confirmed_at
  from auth.users
  where id = auth.uid();

  if current_email is null or confirmed_at is null then
    raise exception 'Confirm your email address before accessing your affiliate application.';
  end if;

  select id into claimed_id
  from public.affiliate_program_applications
  where user_id = auth.uid()
    and is_duplicate = false
  order by created_at desc, id desc
  limit 1;

  if claimed_id is not null then
    return claimed_id;
  end if;

  select id into claimed_id
  from public.affiliate_program_applications
  where user_id is null
    and lower(email) = current_email
    and is_duplicate = false
  order by created_at desc, id desc
  limit 1;

  if claimed_id is not null then
    update public.affiliate_program_applications
    set user_id = auth.uid(), updated_at = now()
    where id = claimed_id
      and user_id is null
      and is_duplicate = false
    returning id into claimed_id;
  end if;

  if claimed_id is null then
    raise exception 'No affiliate application matches this verified email address.';
  end if;

  return claimed_id;
end;
$function$;

revoke all on function private.claim_ecuisine_affiliate_application() from public, anon;
grant execute on function private.claim_ecuisine_affiliate_application() to authenticated;
