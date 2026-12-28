-- ============================================================================
-- Migration: Unstoppable 30-day owner unlock countdown + device-bound auto-login
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Server UTC time RPC (prevents client clock tampering for countdowns)
-- ----------------------------------------------------------------------------
create or replace function public.get_server_time()
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select now();
$$;

revoke all on function public.get_server_time() from public;
grant execute on function public.get_server_time() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Harden public.user_subscriptions with strict 30-day unstoppable lock
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'user_subscriptions_valid_lock_window'
      and conrelid = 'public.user_subscriptions'::regclass
  ) then
    alter table public.user_subscriptions
      add constraint user_subscriptions_valid_lock_window
      check (
        status <> 'active'
        or (
          unlocked_at is not null
          and expires_at is not null
          and expires_at > unlocked_at
        )
      ) not valid;
  end if;
end $$;

-- Ensure clients cannot directly INSERT, UPDATE, or DELETE subscription rows.
revoke insert, update, delete on table public.user_subscriptions from public, anon, authenticated;

drop policy if exists "Users insert own subscription" on public.user_subscriptions;
drop policy if exists "Users update own subscription" on public.user_subscriptions;
drop policy if exists "Users delete own subscription" on public.user_subscriptions;
drop policy if exists "Owners insert subscriptions" on public.user_subscriptions;
drop policy if exists "Owners update subscriptions" on public.user_subscriptions;
drop policy if exists "Owners delete subscriptions" on public.user_subscriptions;

-- Prevent pausing, resetting, shortening, deleting, or bypassing active lock.
create or replace function public.enforce_subscription_lock_window()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    -- Allow FK cascade deletion when the owning profile itself is deleted.
    if pg_trigger_depth() > 1
       and not exists (select 1 from public.profiles p where p.id = old.user_id) then
      return old;
    end if;

    if old.status = 'active'
       and old.expires_at is not null
       and old.expires_at > now() then
      raise exception 'Active subscription countdown cannot be deleted until %', old.expires_at;
    end if;

    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'active'
       and old.expires_at is not null
       and old.expires_at > now() then
      if new.user_id is distinct from old.user_id
         or lower(trim(new.email)) is distinct from lower(trim(old.email))
         or new.status is distinct from old.status
         or new.unlocked_at is distinct from old.unlocked_at
         or new.expires_at is distinct from old.expires_at
         or new.unlocked_by is distinct from old.unlocked_by then
        raise exception 'Active 30-day unlock countdown is locked and cannot be paused, reset, or modified until %', old.expires_at;
      end if;
    end if;

    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_subscription_lock_window on public.user_subscriptions;
create trigger enforce_subscription_lock_window
before update or delete on public.user_subscriptions
for each row execute function public.enforce_subscription_lock_window();

-- Replace owner_unlock_subscription to enforce exact 30-day lock (server UTC)
-- Only blackpearl101206@gmail.com (verified by public.is_owner_user()) can unlock,
-- and an active lock cannot be reset or re-triggered until now() >= expires_at.
create or replace function public.owner_unlock_subscription(
  p_email text,
  p_order_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_email text := lower(trim(coalesce(p_email, '')));
  target_profile public.profiles%rowtype;
  existing_sub public.user_subscriptions%rowtype;
  server_now timestamptz := now();
  result public.user_subscriptions%rowtype;
begin
  if not public.is_owner_user() then
    raise exception 'Only owner blackpearl101206@gmail.com can unlock subscriptions';
  end if;

  if clean_email = '' then
    raise exception 'Target email is required';
  end if;

  if clean_email = 'blackpearl101206@gmail.com' then
    raise exception 'Owner account cannot be unlocked as a subscriber';
  end if;

  select * into target_profile
  from public.profiles
  where lower(trim(email)) = clean_email;

  if target_profile.id is null then
    raise exception 'Profile not found for %', clean_email;
  end if;

  -- Lock any existing subscription row to avoid race conditions / double-click resets.
  select * into existing_sub
  from public.user_subscriptions
  where user_id = target_profile.id
     or lower(trim(email)) = clean_email
  order by case when user_id = target_profile.id then 0 else 1 end
  limit 1
  for update;

  if existing_sub.id is not null
     and existing_sub.status = 'active'
     and existing_sub.expires_at is not null
     and existing_sub.expires_at > server_now then
    raise exception 'Unlock is locked until % (active 30-day countdown cannot be reset)', existing_sub.expires_at;
  end if;

  -- Clean up any stale orphan row with matching email only if not actively locked.
  delete from public.user_subscriptions
  where lower(trim(email)) = clean_email
    and user_id is distinct from target_profile.id
    and (expires_at is null or expires_at <= server_now);

  insert into public.user_subscriptions (
    user_id,
    email,
    status,
    unlocked_at,
    expires_at,
    unlocked_by,
    order_id,
    updated_at
  )
  values (
    target_profile.id,
    clean_email,
    'active',
    server_now,
    server_now + interval '30 days',
    auth.uid()::text,
    p_order_id,
    server_now
  )
  on conflict (user_id) do update
  set status = 'active',
      email = excluded.email,
      unlocked_at = server_now,
      expires_at = server_now + interval '30 days',
      unlocked_by = excluded.unlocked_by,
      order_id = excluded.order_id,
      updated_at = server_now
  where public.user_subscriptions.expires_at is null
     or public.user_subscriptions.expires_at <= server_now
     or public.user_subscriptions.status <> 'active'
  returning * into result;

  if result.id is null then
    raise exception 'Unlock is already active and cannot be reset until the 30-day countdown expires';
  end if;

  return to_jsonb(result);
end;
$$;

revoke all on function public.owner_unlock_subscription(text, text) from public, anon;
grant execute on function public.owner_unlock_subscription(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Device-bound auto-login table, indexes, RLS, and RPCs
-- ----------------------------------------------------------------------------
create table if not exists public.device_bindings (
  id uuid primary key default gen_random_uuid(),
  device_id text not null unique
    check (char_length(trim(device_id)) >= 8 and char_length(trim(device_id)) <= 128),
  user_id uuid not null references public.profiles(id) on delete cascade,
  email text not null
    check (email = lower(trim(email))),
  platform text not null default 'web'
    check (platform in ('android', 'ios', 'web', 'desktop')),
  bound_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  is_active boolean not null default true,
  revoked_at timestamptz
);

create index if not exists device_bindings_user_id_idx
  on public.device_bindings (user_id);

create index if not exists device_bindings_email_idx
  on public.device_bindings (email);

create index if not exists device_bindings_device_active_idx
  on public.device_bindings (device_id, is_active);

alter table public.device_bindings enable row level security;

revoke insert, update, delete on table public.device_bindings from public, anon, authenticated;

drop policy if exists "Users read own device bindings" on public.device_bindings;
create policy "Users read own device bindings"
  on public.device_bindings for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Owners read all device bindings" on public.device_bindings;
create policy "Owners read all device bindings"
  on public.device_bindings for select
  to authenticated
  using (public.is_owner_user());

create or replace function public.bind_device_account(
  p_device_id text,
  p_platform text default 'web'
)
returns public.device_bindings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_device_id text := trim(coalesce(p_device_id, ''));
  clean_platform text := lower(trim(coalesce(p_platform, 'web')));
  caller_profile public.profiles%rowtype;
  result public.device_bindings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if char_length(clean_device_id) < 8 or char_length(clean_device_id) > 128 then
    raise exception 'Invalid device identifier';
  end if;

  if clean_platform not in ('android', 'ios', 'web', 'desktop') then
    clean_platform := 'web';
  end if;

  select * into caller_profile
  from public.profiles
  where id = auth.uid();

  if caller_profile.id is null then
    raise exception 'Profile not found for authenticated user';
  end if;

  insert into public.device_bindings (
    device_id,
    user_id,
    email,
    platform,
    bound_at,
    last_seen_at,
    is_active,
    revoked_at
  )
  values (
    clean_device_id,
    caller_profile.id,
    lower(trim(caller_profile.email)),
    clean_platform,
    now(),
    now(),
    true,
    null
  )
  on conflict (device_id) do update
  set user_id = excluded.user_id,
      email = excluded.email,
      platform = excluded.platform,
      bound_at = now(),
      last_seen_at = now(),
      is_active = true,
      revoked_at = null
  returning * into result;

  return result;
end;
$$;

create or replace function public.unbind_device_account(
  p_device_id text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_device_id text := trim(coalesce(p_device_id, ''));
  rows_affected integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.device_bindings
  set is_active = false,
      revoked_at = now()
  where device_id = clean_device_id
    and (user_id = auth.uid() or public.is_owner_user())
    and is_active = true;

  get diagnostics rows_affected = row_count;
  return rows_affected > 0;
end;
$$;

create or replace function public.get_my_device_binding(
  p_device_id text
)
returns public.device_bindings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_device_id text := trim(coalesce(p_device_id, ''));
  result public.device_bindings%rowtype;
begin
  if auth.uid() is null then
    return null;
  end if;

  update public.device_bindings
  set last_seen_at = now()
  where device_id = clean_device_id
    and user_id = auth.uid()
    and is_active = true
  returning * into result;

  return result;
end;
$$;

revoke all on function public.bind_device_account(text, text) from public, anon;
revoke all on function public.unbind_device_account(text) from public, anon;
revoke all on function public.get_my_device_binding(text) from public, anon;

grant execute on function public.bind_device_account(text, text) to authenticated;
grant execute on function public.unbind_device_account(text) to authenticated;
grant execute on function public.get_my_device_binding(text) to authenticated;

notify pgrst, 'reload schema';
