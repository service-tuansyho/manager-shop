create table if not exists public.orders (
  id bigint generated always as identity primary key,
  paypal_order_id text not null unique,
  paypal_capture_id text,
  customer_name text,
  customer_email text,
  shipping_address jsonb,
  items jsonb not null,
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD',
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'completed')),
  fulfillment_status text not null default 'Processing'
    check (fulfillment_status in ('Processing', 'Shipped', 'Delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;
revoke all on public.orders from public, anon, authenticated;
grant all on public.orders to service_role;
grant usage, select on sequence public.orders_id_seq to service_role;
