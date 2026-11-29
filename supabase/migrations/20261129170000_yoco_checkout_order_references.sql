alter table public.customer_orders
  add column order_number text,
  add column payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'failed')),
  add column yoco_checkout_id text;

create or replace function public.generate_customer_order_number()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order_number text;
begin
  loop
    v_order_number := 'CN' || pg_catalog.lpad(
      pg_catalog.floor(pg_catalog.random() * 1000000000)::bigint::text,
      9,
      '0'
    );

    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_order_number, 0)
    );

    if not exists (
      select 1
      from public.customer_orders as customer_order
      where customer_order.order_number = v_order_number
    ) then
      return v_order_number;
    end if;
  end loop;
end;
$$;

update public.customer_orders
  set order_number = public.generate_customer_order_number()
  where order_number is null;

alter table public.customer_orders
  alter column order_number set default public.generate_customer_order_number(),
  alter column order_number set not null;

create unique index customer_orders_order_number_idx
  on public.customer_orders (order_number);
create unique index customer_orders_yoco_checkout_id_idx
  on public.customer_orders (yoco_checkout_id)
  where yoco_checkout_id is not null;

create table public.customer_order_yoco_checkouts (
  checkout_id text primary key,
  order_id uuid not null references public.customer_orders (id) on delete cascade,
  amount integer not null check (amount >= 200),
  created_at timestamptz not null default now()
);

alter table public.customer_order_yoco_checkouts enable row level security;
revoke all on public.customer_order_yoco_checkouts from anon, authenticated;

revoke all on function public.generate_customer_order_number()
  from public, anon, authenticated;

drop function if exists public.place_customer_order_with_delivery_estimate(
  jsonb,
  text,
  text,
  text,
  numeric
);

create function public.place_customer_order_with_delivery_estimate(
  p_items jsonb,
  p_fulfillment text,
  p_whatsapp text,
  p_delivery_address text,
  p_delivery_distance_km numeric
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_delivery_fee numeric(10, 2);
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Sign in before placing an order.';
  end if;

  if p_fulfillment is null or p_fulfillment not in ('delivery', 'collection') then
    raise exception 'Choose delivery or collection.';
  end if;

  if p_fulfillment = 'delivery' then
    if p_delivery_distance_km is null
      or p_delivery_distance_km < 0
      or p_delivery_distance_km > 999999.99
      or p_delivery_distance_km <> pg_catalog.round(p_delivery_distance_km, 2)
    then
      raise exception 'Allow location access to calculate your delivery fee.';
    end if;

    v_delivery_fee := greatest(
      10::numeric,
      pg_catalog.round(5 + (p_delivery_distance_km * 5), 2)
    );
  elsif p_delivery_distance_km is not null then
    raise exception 'A delivery distance must not be sent for collection orders.';
  end if;

  v_order_id := public.place_customer_order(
    p_items,
    p_fulfillment,
    p_whatsapp,
    p_delivery_address
  );

  if p_fulfillment = 'delivery' then
    update public.customer_orders
      set delivery_distance_km = p_delivery_distance_km,
          delivery_fee = v_delivery_fee
      where id = v_order_id;
  end if;

  select order_number
    into v_order_number
    from public.customer_orders
    where id = v_order_id;

  return v_order_number;
end;
$$;

revoke all on function public.place_customer_order_with_delivery_estimate(
  jsonb,
  text,
  text,
  text,
  numeric
) from public, anon;
grant execute on function public.place_customer_order_with_delivery_estimate(
  jsonb,
  text,
  text,
  text,
  numeric
) to authenticated;

create or replace function public.record_yoco_checkout(
  p_order_number text,
  p_checkout_id text,
  p_amount integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Sign in before starting payment.';
  end if;

  if p_order_number !~ '^CN[0-9]{9}$'
    or p_checkout_id is null
    or pg_catalog.length(p_checkout_id) > 200
    or p_amount is null
    or p_amount < 200
  then
    raise exception 'The checkout reference is invalid.';
  end if;

  insert into public.customer_order_yoco_checkouts (
    checkout_id,
    order_id,
    amount
  )
  select
    p_checkout_id,
    customer_order.id,
    p_amount
  from public.customer_orders as customer_order
  where customer_order.order_number = p_order_number
    and customer_order.customer_id = auth.uid()
    and customer_order.status <> 'cancelled'
    and customer_order.payment_status <> 'paid'
    and pg_catalog.round(customer_order.total_amount * 100)::integer = p_amount;

  if not found then
    raise exception 'The order total changed or the order is no longer payable.';
  end if;

  update public.customer_orders
    set yoco_checkout_id = p_checkout_id,
        payment_status = 'pending'
    where order_number = p_order_number
      and customer_id = auth.uid();
end;
$$;

revoke all on function public.record_yoco_checkout(text, text, integer)
  from public, anon;
grant execute on function public.record_yoco_checkout(text, text, integer)
  to authenticated;

create or replace function public.record_yoco_payment_result(
  p_checkout_id text,
  p_amount integer,
  p_currency text,
  p_payment_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_expected_amount integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception using
      errcode = '42501',
      message = 'Only the payment webhook can record payment results.';
  end if;

  if p_payment_status is null
    or p_currency is null
    or p_amount is null
    or p_checkout_id is null
    or p_payment_status not in ('paid', 'failed')
    or p_currency <> 'ZAR'
    or p_amount <= 0
  then
    raise exception 'The payment result is invalid.';
  end if;

  select checkout.order_id, checkout.amount
    into v_order_id, v_expected_amount
    from public.customer_order_yoco_checkouts as checkout
    where checkout.checkout_id = p_checkout_id;

  if not found then
    raise exception 'The payment checkout was not found.';
  end if;

  if v_expected_amount <> p_amount then
    raise exception 'The payment amount does not match the checkout.';
  end if;

  update public.customer_orders
    set payment_status = case
      when payment_status = 'paid' then 'paid'
      else p_payment_status
    end
    where id = v_order_id
      and pg_catalog.round(total_amount * 100)::integer = p_amount;

  if not found then
    raise exception 'The payment amount does not match the order.';
  end if;
end;
$$;

revoke all on function public.record_yoco_payment_result(text, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.record_yoco_payment_result(text, integer, text, text)
  to service_role;

notify pgrst, 'reload schema';
