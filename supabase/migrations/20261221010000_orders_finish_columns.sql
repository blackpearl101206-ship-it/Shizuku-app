alter table public.orders
  add column if not exists user_email text,
  add column if not exists gmail_submitted_at timestamptz,
  add column if not exists fulfillment_status text,
  add column if not exists completed_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists updated_at timestamptz;

create index if not exists orders_user_email_idx
  on public.orders (lower(user_email));

create index if not exists orders_fulfillment_status_idx
  on public.orders (fulfillment_status);

notify pgrst, 'reload schema';
