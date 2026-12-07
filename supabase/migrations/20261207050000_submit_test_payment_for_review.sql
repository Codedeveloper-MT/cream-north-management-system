alter table public.customer_orders
  drop constraint if exists customer_orders_payment_method_check;

alter table public.customer_orders
  add constraint customer_orders_payment_method_check
  check (payment_method in ('online', 'card', 'cash', 'test'));

create or replace function public.submit_customer_test_payment(
  p_order_number text,
  p_amount_cents integer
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
      message = 'Sign in before submitting a test payment.';
  end if;

  if p_order_number is null
    or p_order_number !~ '^CN[0-9]{9}$'
    or p_amount_cents is null
    or p_amount_cents <= 0
  then
    raise exception 'A valid order number and total are required.';
  end if;

  update public.customer_orders
    set payment_method = 'test',
        payment_status = 'pending'
    where order_number = p_order_number
      and customer_id = auth.uid()
      and order_source = 'customer'
      and status <> 'cancelled'
      and total_amount is not null
      and pg_catalog.round(total_amount * 100) = p_amount_cents
      and (
        (payment_method = 'online' and payment_status = 'unpaid')
        or (payment_method = 'test' and payment_status = 'pending')
      );

  if not found then
    raise exception 'This order cannot accept a test payment submission. Refresh your order and try again.';
  end if;
end;
$$;

revoke all on function public.submit_customer_test_payment(text, integer)
  from public, anon;
grant execute on function public.submit_customer_test_payment(text, integer)
  to authenticated;

notify pgrst, 'reload schema';
