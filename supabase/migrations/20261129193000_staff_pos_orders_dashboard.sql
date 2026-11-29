alter table public.customer_orders
  alter column customer_id drop not null,
  add column if not exists order_source text not null default 'customer'
    check (order_source in ('customer', 'staff')),
  add column if not exists created_by_staff_id uuid
    references public.staff_profiles (id) on delete set null,
  add column if not exists payment_method text not null default 'online'
    check (payment_method in ('online', 'card', 'cash')),
  add column if not exists payment_confirmed_by uuid
    references public.staff_profiles (id) on delete set null,
  add column if not exists payment_confirmed_at timestamptz;

create index if not exists customer_orders_source_created_at_idx
  on public.customer_orders (order_source, created_at desc);

create or replace function public.create_staff_customer_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_phone text,
  p_payment_method text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_staff_id uuid := auth.uid();
  order_id uuid;
  order_reference text;
  current_menu_item_id uuid;
  current_item jsonb;
  item_name text;
  item_quantity integer;
  item_unit_price numeric(10, 2);
  order_subtotal numeric(12, 2) := 0;
  item_count integer;
begin
  if current_staff_id is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can create in-store orders.';
  end if;

  if p_payment_method is null or p_payment_method not in ('card', 'cash') then
    raise exception 'Choose card or cash as the payment method.';
  end if;
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception 'Add menu items before creating the order.';
  end if;

  select pg_catalog.count(*)
    into item_count
    from pg_catalog.jsonb_array_elements(p_items);
  if item_count = 0 or item_count > 100 then
    raise exception 'An order must contain between 1 and 100 different items.';
  end if;
  if (
    select pg_catalog.count(distinct item.value ->> 'id')
    from pg_catalog.jsonb_array_elements(p_items) as item(value)
  ) <> item_count then
    raise exception 'Each menu item can only appear once in the order.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(p_customer_name, ''))) > 120 then
    raise exception 'Customer name cannot exceed 120 characters.';
  end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_customer_phone, ''))) > 40 then
    raise exception 'Phone number cannot exceed 40 characters.';
  end if;

  insert into public.customer_orders (
    customer_id,
    created_by_staff_id,
    order_source,
    payment_method,
    customer_name,
    customer_email,
    customer_phone,
    fulfillment_method,
    delivery_fee,
    payment_status
  )
  values (
    null,
    current_staff_id,
    'staff',
    p_payment_method,
    coalesce(nullif(pg_catalog.btrim(p_customer_name), ''), 'Walk-in customer'),
    '',
    coalesce(pg_catalog.btrim(p_customer_phone), ''),
    'collection',
    0,
    'pending'
  )
  returning id into order_id;

  for current_item in
    select value from pg_catalog.jsonb_array_elements(p_items)
  loop
    if pg_catalog.jsonb_typeof(current_item -> 'id') is distinct from 'string'
      or pg_catalog.jsonb_typeof(current_item -> 'quantity') is distinct from 'number'
      or (current_item ->> 'quantity') !~ '^[1-9][0-9]*$'
    then
      raise exception 'The order contains an invalid menu item or quantity.';
    end if;

    begin
      current_menu_item_id := (current_item ->> 'id')::uuid;
    exception
      when invalid_text_representation then
        raise exception 'The order contains an invalid menu item.';
    end;

    item_quantity := (current_item ->> 'quantity')::integer;
    if item_quantity > 999 then
      raise exception 'An item quantity cannot exceed 999.';
    end if;

    select menu_item.name, menu_item.price
      into item_name, item_unit_price
      from public.menu_items as menu_item
      where menu_item.id = current_menu_item_id
        and menu_item.status = 'approved'
        and menu_item.is_available
      for key share;

    if not found then
      raise exception 'A menu item is no longer available. Refresh and try again.';
    end if;

    insert into public.customer_order_items (
      order_id,
      menu_item_id,
      item_name,
      quantity,
      unit_price,
      line_total
    )
    values (
      order_id,
      current_menu_item_id,
      item_name,
      item_quantity,
      item_unit_price,
      item_unit_price * item_quantity
    );

    order_subtotal := order_subtotal + (item_unit_price * item_quantity);
  end loop;

  update public.customer_orders
    set subtotal = order_subtotal
    where id = order_id
    returning order_number into order_reference;

  return pg_catalog.jsonb_build_object(
    'order_number', order_reference,
    'total_amount', order_subtotal,
    'payment_method', p_payment_method,
    'payment_status', 'pending'
  );
end;
$$;

create or replace function public.confirm_staff_order_payment(
  p_order_id uuid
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
      message = 'Only active staff can confirm in-store payments.';
  end if;

  update public.customer_orders
    set payment_status = 'paid',
        payment_confirmed_by = auth.uid(),
        payment_confirmed_at = now()
    where id = p_order_id
      and order_source = 'staff'
      and payment_method in ('card', 'cash')
      and payment_status = 'pending';

  if not found then
    raise exception 'This in-store order is not awaiting payment confirmation.';
  end if;
end;
$$;

create or replace function public.get_staff_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today_in_south_africa date :=
    (now() at time zone 'Africa/Johannesburg')::date;
  today_start timestamptz :=
    (today_in_south_africa::timestamp at time zone 'Africa/Johannesburg');
  tomorrow_start timestamptz :=
    ((today_in_south_africa + 1)::timestamp at time zone 'Africa/Johannesburg');
  yesterday_start timestamptz :=
    ((today_in_south_africa - 1)::timestamp at time zone 'Africa/Johannesburg');
  week_start timestamptz :=
    ((today_in_south_africa - 6)::timestamp at time zone 'Africa/Johannesburg');
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can view the dashboard.';
  end if;

  return pg_catalog.jsonb_build_object(
    'today_sales',
    (
      select coalesce(pg_catalog.sum(order_record.total_amount), 0)
      from public.customer_orders as order_record
      where order_record.created_at >= today_start
        and order_record.created_at < tomorrow_start
        and order_record.payment_status = 'paid'
        and order_record.status <> 'cancelled'
    ),
    'today_order_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= today_start
        and order_record.created_at < tomorrow_start
        and order_record.status <> 'cancelled'
    ),
    'in_progress_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= today_start
        and order_record.created_at < tomorrow_start
        and order_record.status in ('pending', 'confirmed')
    ),
    'completed_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= today_start
        and order_record.created_at < tomorrow_start
        and order_record.status = 'completed'
    ),
    'yesterday_sales',
    (
      select coalesce(pg_catalog.sum(order_record.total_amount), 0)
      from public.customer_orders as order_record
      where order_record.created_at >= yesterday_start
        and order_record.created_at < today_start
        and order_record.payment_status = 'paid'
        and order_record.status <> 'cancelled'
    ),
    'yesterday_order_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= yesterday_start
        and order_record.created_at < today_start
        and order_record.status <> 'cancelled'
    ),
    'daily_sales',
    (
      select coalesce(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'date', pg_catalog.to_char(day_range.sale_day, 'YYYY-MM-DD'),
            'total', daily_total.amount
          )
          order by day_range.sale_day
        ),
        '[]'::jsonb
      )
      from pg_catalog.generate_series(
        today_in_south_africa - 6,
        today_in_south_africa,
        interval '1 day'
      ) as day_range(sale_day)
      cross join lateral (
        select coalesce(pg_catalog.sum(order_record.total_amount), 0) as amount
        from public.customer_orders as order_record
        where order_record.created_at >=
          (day_range.sale_day::date::timestamp at time zone 'Africa/Johannesburg')
          and order_record.created_at <
          ((day_range.sale_day::date + 1)::timestamp at time zone 'Africa/Johannesburg')
          and order_record.payment_status = 'paid'
          and order_record.status <> 'cancelled'
      ) as daily_total
    ),
    'recent_orders',
    (
      select coalesce(
        pg_catalog.jsonb_agg(recent_order.details order by recent_order.created_at desc),
        '[]'::jsonb
      )
      from (
        select
          order_record.created_at,
          pg_catalog.jsonb_build_object(
            'id', order_record.id,
            'order_number', order_record.order_number,
            'customer_name', order_record.customer_name,
            'item_count',
              coalesce((
                select pg_catalog.sum(order_item.quantity)
                from public.customer_order_items as order_item
                where order_item.order_id = order_record.id
              ), 0),
            'total_amount', order_record.total_amount,
            'status', order_record.status,
            'order_source', order_record.order_source,
            'payment_method', order_record.payment_method,
            'payment_status', order_record.payment_status
          ) as details
        from public.customer_orders as order_record
        order by order_record.created_at desc
        limit 5
      ) as recent_order
    ),
    'popular_products',
    (
      select coalesce(
        pg_catalog.jsonb_agg(popular_product.details order by popular_product.quantity_sold desc),
        '[]'::jsonb
      )
      from (
        select
          pg_catalog.jsonb_build_object(
            'name', order_item.item_name,
            'quantity_sold', pg_catalog.sum(order_item.quantity),
            'price', pg_catalog.max(order_item.unit_price)
          ) as details,
          pg_catalog.sum(order_item.quantity) as quantity_sold
        from public.customer_order_items as order_item
        join public.customer_orders as order_record
          on order_record.id = order_item.order_id
        where order_record.created_at >= week_start
          and order_record.created_at < tomorrow_start
          and order_record.payment_status = 'paid'
          and order_record.status <> 'cancelled'
        group by order_item.menu_item_id, order_item.item_name
        order by pg_catalog.sum(order_item.quantity) desc
        limit 4
      ) as popular_product
    )
  );
end;
$$;

revoke all on function public.create_staff_customer_order(jsonb, text, text, text)
  from public, anon;
revoke all on function public.confirm_staff_order_payment(uuid)
  from public, anon;
revoke all on function public.get_staff_dashboard_summary()
  from public, anon;

grant execute on function public.create_staff_customer_order(jsonb, text, text, text)
  to authenticated;
grant execute on function public.confirm_staff_order_payment(uuid)
  to authenticated;
grant execute on function public.get_staff_dashboard_summary()
  to authenticated;
