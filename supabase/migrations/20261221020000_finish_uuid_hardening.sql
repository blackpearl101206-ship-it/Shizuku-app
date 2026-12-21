alter table public.orders
  add column if not exists user_email text,
  add column if not exists gmail_submitted_at timestamptz,
  add column if not exists fulfillment_status text,
  add column if not exists completed_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists updated_at timestamptz;

alter table public.user_subscriptions
  alter column unlocked_by type text
  using unlocked_by::text;

notify pgrst, 'reload schema';
