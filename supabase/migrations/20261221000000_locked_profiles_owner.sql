create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'user',
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists email text,
  add column if not exists role text,
  add column if not exists created_at timestamptz;

update public.profiles
set email = lower(trim(email))
where email is distinct from lower(trim(email));

alter table public.profiles
  alter column email set not null,
  alter column role set default 'user',
  alter column role set not null,
  alter column created_at set default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_email_lowercase'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_email_lowercase
      check (email = lower(trim(email)));
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('user', 'owner'));
  end if;
end $$;

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete cascade,
  email text not null unique,
  status text not null default 'expired'
    check (status in ('active', 'expired', 'revoked')),
  unlocked_at timestamptz,
  expires_at timestamptz,
  unlocked_by text,
  order_id text,
  updated_at timestamptz not null default now()
);

alter table public.user_subscriptions
  add column if not exists user_id uuid,
  add column if not exists email text,
  add column if not exists status text,
  add column if not exists unlocked_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists unlocked_by text,
  add column if not exists order_id text,
  add column if not exists updated_at timestamptz;

create table if not exists public.app_content (
  id text primary key,
  courses jsonb not null default '[]'::jsonb,
  ads jsonb not null default '[]'::jsonb,
  deleted_course_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists user_email text,
  add column if not exists gmail_submitted_at timestamptz,
  add column if not exists fulfillment_status text,
  add column if not exists updated_at timestamptz;

create index if not exists profiles_email_idx on public.profiles (email);
create index if not exists subscriptions_email_idx on public.user_subscriptions (email);
create index if not exists subscriptions_status_expires_idx
  on public.user_subscriptions (status, expires_at);
create index if not exists orders_user_email_idx on public.orders (lower(user_email));

alter table public.profiles enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.app_content enable row level security;

create or replace function public.is_owner_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and lower(coalesce(auth.jwt()->>'email', '')) =
        'blackpearl101206@gmail.com'
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and lower(p.email) = 'blackpearl101206@gmail.com'
        and p.role = 'owner'
    );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_owner_user();
$$;

create or replace function public.has_active_subscription()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_subscriptions s
    where s.user_id = auth.uid()
      and s.status = 'active'
      and s.expires_at > now()
  );
$$;

revoke all on function public.is_owner_user() from public;
revoke all on function public.is_owner() from public;
revoke all on function public.has_active_subscription() from public;
grant execute on function public.is_owner_user() to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.has_active_subscription() to authenticated;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Owners read all profiles" on public.profiles;
create policy "Owners read all profiles"
  on public.profiles for select
  to authenticated
  using (public.is_owner_user());

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = 'user'
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_email text := lower(trim(coalesce(new.email, '')));
  clean_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    split_part(clean_email, '@', 1)
  );
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    role,
    created_at
  )
  values (
    new.id,
    clean_email,
    clean_name,
    case when clean_email = 'blackpearl101206@gmail.com' then 'owner' else 'user' end,
    coalesce(new.created_at, now())
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = coalesce(excluded.full_name, public.profiles.full_name),
      role = public.profiles.role;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (id, email, full_name, role, created_at)
select
  u.id,
  lower(trim(u.email)),
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
    split_part(lower(trim(u.email)), '@', 1)
  ),
  case
    when lower(trim(u.email)) = 'blackpearl101206@gmail.com' then 'owner'
    else 'user'
  end,
  u.created_at
from auth.users u
where u.email is not null
on conflict (id) do update
set email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    role =
      case
        when excluded.email = 'blackpearl101206@gmail.com' then 'owner'
        else 'user'
      end;

create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.role is distinct from old.role
      and not public.is_owner_user() then
      raise exception 'Only the owner account can change profile roles';
    end if;
  end if;

  if new.role = 'owner'
    and lower(new.email) <> 'blackpearl101206@gmail.com' then
    raise exception 'Only blackpearl101206@gmail.com may be an owner';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_profile_role_escalation on public.profiles;
create trigger prevent_profile_role_escalation
before insert or update on public.profiles
for each row execute function public.prevent_profile_role_escalation();

drop policy if exists "Users read own subscription" on public.user_subscriptions;
create policy "Users read own subscription"
  on public.user_subscriptions for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Owners read all subscriptions" on public.user_subscriptions;
create policy "Owners read all subscriptions"
  on public.user_subscriptions for select
  to authenticated
  using (public.is_owner_user());

create or replace function public.owner_search_users(p_query text default '')
returns table (
  id uuid,
  email text,
  role text,
  created_at timestamptz,
  status text,
  unlocked_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.email,
    p.role,
    p.created_at,
    s.status,
    s.unlocked_at,
    s.expires_at,
    s.updated_at
  from public.profiles p
  left join public.user_subscriptions s on s.user_id = p.id
  where public.is_owner_user()
    and (
      coalesce(trim(p_query), '') = ''
      or p.email like '%' || lower(trim(p_query)) || '%'
    )
  order by p.email;
$$;

revoke all on function public.owner_search_users(text) from public;
grant execute on function public.owner_search_users(text) to authenticated;

create or replace function public.owner_unlock_subscription(
  p_email text,
  p_order_id text default null
)
returns public.user_subscriptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  clean_email text := lower(trim(p_email));
  target_profile public.profiles%rowtype;
  result public.user_subscriptions%rowtype;
begin
  if not public.is_owner_user() then
    raise exception 'owner access required';
  end if;

  if clean_email = 'blackpearl101206@gmail.com' then
    raise exception 'owner account cannot be unlocked as a subscriber';
  end if;

  select * into target_profile
  from public.profiles
  where email = clean_email;

  if target_profile.id is null then
    raise exception 'profile not found';
  end if;

  delete from public.user_subscriptions
  where email = clean_email
    and user_id is distinct from target_profile.id;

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
    now(),
    now() + interval '1 month',
    auth.uid()::text,
    p_order_id,
    now()
  )
  on conflict (user_id) do update
  set status = 'active',
      email = excluded.email,
      unlocked_at = now(),
      expires_at = now() + interval '1 month',
      unlocked_by = excluded.unlocked_by,
      order_id = excluded.order_id,
      updated_at = now()
  returning * into result;

  return result;
end;
$$;

revoke all on function public.owner_unlock_subscription(text, text) from public;
grant execute on function public.owner_unlock_subscription(text, text) to authenticated;

drop policy if exists "Authenticated users read app content" on public.app_content;
create policy "Authenticated users read app content"
  on public.app_content for select
  to authenticated
  using (true);

drop policy if exists "Owners insert app content" on public.app_content;
create policy "Owners insert app content"
  on public.app_content for insert
  to authenticated
  with check (public.is_owner_user());

drop policy if exists "Owners update app content" on public.app_content;
create policy "Owners update app content"
  on public.app_content for update
  to authenticated
  using (public.is_owner_user())
  with check (public.is_owner_user());
