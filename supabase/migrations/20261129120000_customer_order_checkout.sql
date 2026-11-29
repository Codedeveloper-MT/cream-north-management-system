create table if not exists public.customer_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  whatsapp text,
  fulfillment_method text not null
    check (fulfillment_method in ('delivery', 'collection')),
  delivery_address text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  delivery_fee numeric(10, 2) check (delivery_fee is null or delivery_fee >= 0),
  total_amount numeric(12, 2)
    generated always as (subtotal + delivery_fee) stored,
  delivery_fee_set_by uuid references public.staff_profiles (id) on delete set null,
  delivery_fee_set_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    fulfillment_method = 'delivery'
    or (fulfillment_method = 'collection' and delivery_fee = 0)
  )
);

create index if not exists customer_orders_customer_created_at_idx
  on public.customer_orders (customer_id, created_at desc);
create index if not exists customer_orders_created_at_idx
  on public.customer_orders (created_at desc);

create table if not exists public.customer_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders (id) on delete cascade,
  menu_item_id uuid not null,
  item_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  unique (order_id, menu_item_id)
);

create index if not exists customer_order_items_order_id_idx
  on public.customer_order_items (order_id);

alter table public.customer_orders enable row level security;
alter table public.customer_order_items enable row level security;
revoke all on public.customer_orders, public.customer_order_items from anon, authenticated;
grant select on public.customer_orders, public.customer_order_items to authenticated;

drop policy if exists "Customers and staff can read customer orders" on public.customer_orders;
create policy "Customers and staff can read customer orders"
  on public.customer_orders for select
  to authenticated
  using (customer_id = auth.uid() or public.is_active_staff());

drop policy if exists "Customers and staff can read order items" on public.customer_order_items;
create policy "Customers and staff can read order items"
  on public.customer_order_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.customer_orders as customer_order
      where customer_order.id = order_id
        and (
          customer_order.customer_id = auth.uid()
          or public.is_active_staff()
        )
    )
  );

create or replace function public.place_customer_order(
  p_items jsonb,
  p_fulfillment text,
  p_whatsapp text,
  p_delivery_address text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_customer_name text;
  v_customer_email text;
  v_customer_phone text;
  v_order_id uuid;
  v_cart_item jsonb;
  v_menu_item_id uuid;
  v_item_name text;
  v_quantity integer;
  v_unit_price numeric(10, 2);
  v_expected_price numeric(10, 2);
  v_subtotal numeric(12, 2) := 0;
  v_item_count integer;
begin
  if v_customer_id is null then
    raise exception using errcode = '42501', message = 'Sign in before placing an order.';
  end if;

  if p_fulfillment is null or p_fulfillment not in ('delivery', 'collection') then
    raise exception 'Choose delivery or collection.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'The basket is invalid. Refresh it and try again.';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one menu item before placing an order.';
  end if;

  select count(*) into v_item_count from jsonb_array_elements(p_items);
  if v_item_count > 100 then
    raise exception 'An order cannot contain more than 100 different items.';
  end if;

  select
    coalesce(
      nullif(pg_catalog.btrim(customer.full_name), ''),
      nullif(pg_catalog.btrim(user_record.raw_user_meta_data ->> 'full_name'), ''),
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(customer.email), ''),
      user_record.email,
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(customer.phone_number), ''),
      user_record.phone,
      user_record.raw_user_meta_data ->> 'phone',
      ''
    )
  into v_customer_name, v_customer_email, v_customer_phone
  from auth.users as user_record
  left join public.customer_profiles as customer on customer.id = user_record.id
  where user_record.id = v_customer_id;

  if not found or v_customer_name = '' or v_customer_email = '' or v_customer_phone = '' then
    raise exception 'Your account is missing name, email, or phone details. Update your account before ordering.';
  end if;

  insert into public.customer_orders (
    customer_id,
    customer_name,
    customer_email,
    customer_phone,
    whatsapp,
    fulfillment_method,
    delivery_address,
    delivery_fee
  )
  values (
    v_customer_id,
    v_customer_name,
    v_customer_email,
    v_customer_phone,
    nullif(pg_catalog.btrim(p_whatsapp), ''),
    p_fulfillment,
    nullif(pg_catalog.btrim(p_delivery_address), ''),
    case when p_fulfillment = 'collection' then 0 else null end
  )
  returning id into v_order_id;

  for v_cart_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_cart_item -> 'id') is distinct from 'string'
      or jsonb_typeof(v_cart_item -> 'quantity') is distinct from 'number'
      or jsonb_typeof(v_cart_item -> 'price') is distinct from 'number'
      or (v_cart_item ->> 'quantity') !~ '^[1-9][0-9]*$'
    then
      raise exception 'The basket contains an invalid menu item or quantity.';
    end if;

    v_menu_item_id := (v_cart_item ->> 'id')::uuid;
    v_quantity := (v_cart_item ->> 'quantity')::integer;
    v_expected_price := (v_cart_item ->> 'price')::numeric;
    if v_quantity > 999 then
      raise exception 'An item quantity cannot exceed 999.';
    end if;

    select item.name, item.price
      into v_item_name, v_unit_price
      from public.menu_items as item
      where item.id = v_menu_item_id
        and item.status = 'approved'
        and item.is_available
      for key share;

    if not found then
      raise exception 'A menu item in your basket is no longer available. Refresh the menu and try again.';
    end if;
    if v_unit_price is distinct from v_expected_price then
      raise exception 'The price for % has changed. Remove it from your basket and add it again before ordering.',
        v_item_name;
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
      v_order_id,
      v_menu_item_id,
      v_item_name,
      v_quantity,
      v_unit_price,
      v_unit_price * v_quantity
    );

    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
  end loop;

  update public.customer_orders
    set subtotal = v_subtotal
    where id = v_order_id;

  return v_order_id;
end;
$$;

create or replace function public.set_customer_order_delivery_fee(
  p_order_id uuid,
  p_delivery_fee numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fulfillment text;
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can set an order delivery fee.';
  end if;

  if p_delivery_fee is null
    or p_delivery_fee < 0
    or p_delivery_fee <> round(p_delivery_fee, 2)
  then
    raise exception 'Enter a delivery fee with no more than two decimal places.';
  end if;

  select fulfillment_method
    into v_fulfillment
    from public.customer_orders
    where id = p_order_id
    for update;

  if not found then
    raise exception 'Customer order not found.';
  end if;
  if v_fulfillment <> 'delivery' then
    raise exception 'A delivery fee can only be set for delivery orders.';
  end if;

  update public.customer_orders
    set delivery_fee = p_delivery_fee,
        delivery_fee_set_by = auth.uid(),
        delivery_fee_set_at = pg_catalog.now()
    where id = p_order_id;
end;
$$;

revoke all on function public.place_customer_order(jsonb, text, text, text)
  from public, anon;
revoke all on function public.set_customer_order_delivery_fee(uuid, numeric)
  from public, anon;
grant execute on function public.place_customer_order(jsonb, text, text, text)
  to authenticated;
grant execute on function public.set_customer_order_delivery_fee(uuid, numeric)
  to authenticated;

notify pgrst, 'reload schema';
