alter table public.customer_orders
  drop constraint if exists customer_orders_status_check,
  add constraint customer_orders_status_check
    check (status in ('pending', 'confirmed', 'ready', 'completed', 'cancelled'));

create or replace function public.set_staff_customer_order_status(
  p_order_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can update order status.';
  end if;

  if p_status is null
    or p_status not in ('pending', 'confirmed', 'ready', 'completed', 'cancelled')
  then
    raise exception 'Choose a valid order status.';
  end if;

  update public.customer_orders
    set status = p_status
    where id = p_order_id;

  if not found then
    raise exception 'Customer order not found.';
  end if;
end;
$$;

create or replace function public.get_customer_order_status(
  p_order_number text,
  p_phone text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order_number text := pg_catalog.upper(
    pg_catalog.regexp_replace(
      pg_catalog.btrim(coalesce(p_order_number, '')),
      '[^A-Za-z0-9]',
      '',
      'g'
    )
  );
  v_phone text := pg_catalog.regexp_replace(
    coalesce(p_phone, ''),
    '[^0-9]',
    '',
    'g'
  );
  v_result jsonb;
begin
  if v_order_number !~ '^CN[0-9]{9}$'
    or pg_catalog.length(v_phone) < 7
    or pg_catalog.length(v_phone) > 15
  then
    raise exception 'Enter a valid order number and phone number.';
  end if;

  select pg_catalog.jsonb_build_object(
    'order_number', order_record.order_number,
    'status', order_record.status
  )
    into v_result
    from public.customer_orders as order_record
    where order_record.order_number = v_order_number
      and (
        pg_catalog.regexp_replace(
          coalesce(order_record.customer_phone, ''),
          '[^0-9]',
          '',
          'g'
        ) = v_phone
        or pg_catalog.regexp_replace(
          coalesce(order_record.whatsapp, ''),
          '[^0-9]',
          '',
          'g'
        ) = v_phone
      );

  return v_result;
end;
$$;

revoke all on function public.set_staff_customer_order_status(uuid, text)
  from public, anon;
revoke all on function public.get_customer_order_status(text, text)
  from public, authenticated;

grant execute on function public.set_staff_customer_order_status(uuid, text)
  to authenticated;
grant execute on function public.get_customer_order_status(text, text)
  to anon, authenticated;

notify pgrst, 'reload schema';
