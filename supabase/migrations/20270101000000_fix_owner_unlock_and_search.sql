-- ============================================================================
-- Migration: Fix owner_unlock_subscription UUID type mismatch, align
-- owner_search_users return columns with OwnerStudioModal, tighten grants,
-- and enable Supabase Realtime on public.user_subscriptions.
-- ============================================================================

-- 1. Fix owner_unlock_subscription: unlocked_by may be uuid (with FK to profiles)
--    or text depending on historical migrations. Use auth.uid() directly for uuid
--    so unlocking never fails with ERROR 42804 (type mismatch).
do $$
declare
  v_unlocked_by_type text;
  v_unlocked_by_expr text;
begin
  select data_type
    into v_unlocked_by_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'user_subscriptions'
    and column_name = 'unlocked_by';

  v_unlocked_by_expr :=
    case
      when v_unlocked_by_type = 'uuid' then 'auth.uid()'
      else 'auth.uid()::text'
    end;

  execute format($fn$
    create or replace function public.owner_unlock_subscription(
      p_email text,
      p_order_id text default null
    )
    returns jsonb
    language plpgsql
    security definer
    set search_path = public, pg_temp
    as $body$
    declare
      clean_email text := lower(trim(coalesce(p_email, '')));
      target_profile public.profiles%%rowtype;
      existing_sub public.user_subscriptions%%rowtype;
      server_now timestamptz := now();
      result public.user_subscriptions%%rowtype;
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
      where lower(trim(email)) = clean_email
      limit 1;

      if target_profile.id is null then
        raise exception 'Profile not found for %%', clean_email;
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
        raise exception 'Unlock is locked until %% (active 30-day countdown cannot be reset)', existing_sub.expires_at;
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
        %s,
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
    $body$;
  $fn$, v_unlocked_by_expr);
end $$;

revoke all on function public.owner_unlock_subscription(text, text) from public, anon;
grant execute on function public.owner_unlock_subscription(text, text) to authenticated;

-- 2. Recreate owner_search_users with the exact column contract expected by
--    OwnerStudioModal (id, email, role, created_at, status, unlocked_at, expires_at, updated_at).
drop function if exists public.owner_search_users(text);

create function public.owner_search_users(p_query text default '')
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
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
begin
  if not public.is_owner_user() then
    raise exception 'Only owner blackpearl101206@gmail.com can search users';
  end if;

  return query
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
  left join lateral (
    select us.status, us.unlocked_at, us.expires_at, us.updated_at
    from public.user_subscriptions us
    where us.user_id = p.id
       or lower(trim(us.email)) = lower(trim(p.email))
    order by case when us.user_id = p.id then 0 else 1 end,
             us.updated_at desc nulls last
    limit 1
  ) s on true
  where v_query = ''
     or lower(p.email) like '%' || v_query || '%'
  order by p.email asc
  limit 100;
end;
$$;

revoke all on function public.owner_search_users(text) from public, anon;
grant execute on function public.owner_search_users(text) to authenticated;

-- 3. Tighten has_active_subscription to use safe search_path & explicit check
create or replace function public.has_active_subscription()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.user_subscriptions us
      where (
        us.user_id = auth.uid()
        or lower(trim(coalesce(us.email, ''))) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
      )
        and us.status = 'active'
        and us.expires_at > now()
    );
$$;

revoke all on function public.has_active_subscription() from public, anon;
grant execute on function public.has_active_subscription() to authenticated;

-- 4. Enable Realtime on public.user_subscriptions so unlocked learners gain access immediately.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'user_subscriptions'
     ) then
    alter publication supabase_realtime add table public.user_subscriptions;
  end if;
end $$;

notify pgrst, 'reload schema';
