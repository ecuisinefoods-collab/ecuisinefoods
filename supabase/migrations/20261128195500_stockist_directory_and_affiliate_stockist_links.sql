-- Managed stockist directory and linked affiliate stock sources.
begin;

create table if not exists public.stockists (
  id uuid primary key default gen_random_uuid(),
  stockist_code text not null unique default (
    'STK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  business_name text not null,
  contact_person text,
  phone text not null,
  email text,
  state text not null,
  city text not null,
  address text,
  notes text,
  status text not null default 'active'
    check (status = any (array['active'::text, 'inactive'::text])),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stockists_business_name_not_blank check (length(trim(business_name)) > 0),
  constraint stockists_phone_not_blank check (length(trim(phone)) > 0),
  constraint stockists_state_not_blank check (length(trim(state)) > 0),
  constraint stockists_city_not_blank check (length(trim(city)) > 0)
);

create index if not exists stockists_status_location_idx
  on public.stockists(status, state, city);
create index if not exists stockists_business_name_idx
  on public.stockists(lower(business_name));

alter table public.stockists enable row level security;

revoke all on table public.stockists from public, anon;
grant select, insert, update on table public.stockists to authenticated;

create policy "Owner and store managers can view stockists"
  on public.stockists for select
  to authenticated
  using (private.has_admin_role(array['owner','store_manager']));

create policy "Owner and store managers can add stockists"
  on public.stockists for insert
  to authenticated
  with check (private.has_admin_role(array['owner','store_manager']));

create policy "Owner and store managers can update stockists"
  on public.stockists for update
  to authenticated
  using (private.has_admin_role(array['owner','store_manager']))
  with check (private.has_admin_role(array['owner','store_manager']));

-- Historical transfers retain their original source_name. New stockist transfers
-- also keep a foreign-key link so the directory record can be maintained.
alter table public.affiliate_program_stock_transfers
  add column if not exists stockist_id uuid
  references public.stockists(id) on delete set null;

create index if not exists affiliate_program_stock_transfers_stockist_idx
  on public.affiliate_program_stock_transfers(stockist_id)
  where stockist_id is not null;

-- This wrapper deliberately keeps the original stock-transfer RPC intact for
-- compatibility. It resolves the selected active stockist, calls the existing
-- owner-verified transfer function, and links the resulting transfer record.
create or replace function public.affiliate_program_record_stock_transfer_with_stockist(
  p_member_id uuid,
  p_source_type text,
  p_source_name text,
  p_payment_status text,
  p_payment_reference text,
  p_notes text,
  p_items jsonb,
  p_stockist_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_transfer_id uuid;
  v_source_name text := nullif(trim(p_source_name), '');
  v_stockist_code text;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.admin_profiles a
    where a.user_id = auth.uid()
      and a.role = 'owner'
      and a.is_active = true
  ) then
    raise exception 'Only the active account owner can record stock transfers.';
  end if;

  if p_source_type = 'stockist' then
    if p_stockist_id is null then
      raise exception 'Choose a stockist from the stockist directory.';
    end if;

    select s.business_name, s.stockist_code
      into v_source_name, v_stockist_code
    from public.stockists s
    where s.id = p_stockist_id
      and s.status = 'active';

    if not found then
      raise exception 'The selected stockist is unavailable or inactive.';
    end if;
  elsif p_stockist_id is not null then
    raise exception 'A stockist record can only be linked to a stockist source.';
  end if;

  v_transfer_id := public.affiliate_program_record_stock_transfer(
    p_member_id,
    p_source_type,
    v_source_name,
    p_payment_status,
    p_payment_reference,
    p_notes,
    p_items
  );

  if p_stockist_id is not null then
    update public.affiliate_program_stock_transfers
    set stockist_id = p_stockist_id
    where id = v_transfer_id;

    insert into public.affiliate_program_audit_log (
      actor_user_id, entity_type, entity_id, action, after_data
    ) values (
      auth.uid(),
      'stock_transfer',
      v_transfer_id,
      'stockist_source_linked',
      jsonb_build_object(
        'stockist_id', p_stockist_id,
        'stockist_code', v_stockist_code,
        'stockist_name', v_source_name
      )
    );
  end if;

  return v_transfer_id;
end;
$$;

revoke all on function public.affiliate_program_record_stock_transfer_with_stockist(uuid,text,text,text,text,text,jsonb,uuid)
  from public, anon, authenticated;
grant execute on function public.affiliate_program_record_stock_transfer_with_stockist(uuid,text,text,text,text,text,jsonb,uuid)
  to authenticated;

commit;
