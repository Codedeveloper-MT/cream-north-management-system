grant select (id, customer_id, status, payment_status, total_amount)
  on public.customer_orders
  to service_role;

grant update (payment_status)
  on public.customer_orders
  to service_role;
