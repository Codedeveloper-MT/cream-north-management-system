create or replace function public.get_staff_dashboard_summary_for_range(
  p_start_date date,
  p_end_date date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  range_days integer;
  start_at timestamptz;
  end_at timestamptz;
  previous_start_at timestamptz;
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can view the dashboard.';
  end if;

  if p_start_date is null
    or p_end_date is null
    or p_end_date < p_start_date
    or p_end_date - p_start_date >= 90 then
    raise exception using
      errcode = '22023',
      message = 'Choose a valid date range of 90 days or less.';
  end if;

  range_days := p_end_date - p_start_date + 1;
  start_at := p_start_date::timestamp at time zone 'Africa/Johannesburg';
  end_at := (p_end_date + 1)::timestamp at time zone 'Africa/Johannesburg';
  previous_start_at :=
    (p_start_date - range_days)::timestamp at time zone 'Africa/Johannesburg';

  return pg_catalog.jsonb_build_object(
    'period_sales',
    (
      select coalesce(pg_catalog.sum(order_record.total_amount), 0)
      from public.customer_orders as order_record
      where order_record.created_at >= start_at
        and order_record.created_at < end_at
        and order_record.payment_status = 'paid'
        and order_record.status <> 'cancelled'
    ),
    'period_order_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= start_at
        and order_record.created_at < end_at
        and order_record.status <> 'cancelled'
    ),
    'in_progress_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= start_at
        and order_record.created_at < end_at
        and order_record.status in ('pending', 'confirmed')
    ),
    'completed_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= start_at
        and order_record.created_at < end_at
        and order_record.status = 'completed'
    ),
    'previous_period_sales',
    (
      select coalesce(pg_catalog.sum(order_record.total_amount), 0)
      from public.customer_orders as order_record
      where order_record.created_at >= previous_start_at
        and order_record.created_at < start_at
        and order_record.payment_status = 'paid'
        and order_record.status <> 'cancelled'
    ),
    'previous_period_order_count',
    (
      select pg_catalog.count(*)
      from public.customer_orders as order_record
      where order_record.created_at >= previous_start_at
        and order_record.created_at < start_at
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
        p_start_date::timestamp,
        p_end_date::timestamp,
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
        where order_record.created_at >= start_at
          and order_record.created_at < end_at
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
        where order_record.created_at >= start_at
          and order_record.created_at < end_at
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

revoke all on function public.get_staff_dashboard_summary_for_range(date, date)
  from public, anon;
grant execute on function public.get_staff_dashboard_summary_for_range(date, date)
  to authenticated;
