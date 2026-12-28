-- ============================================================================
-- Migration: Performance indexes, lightweight content metadata RPC,
-- and safe defaults for future course/lesson additions
-- ============================================================================

-- 1. Additional indexes for fast ordered queries & subscription checks
create index if not exists ads_active_created_idx
  on public.ads (active, created_at desc);

create index if not exists courses_owner_created_page_idx
  on public.courses (is_owner_created, page_number asc);

create index if not exists lessons_course_pos_updated_idx
  on public.lessons (course_id, "position" asc, updated_at desc);

create index if not exists user_subscriptions_user_status_expires_idx
  on public.user_subscriptions (user_id, status, expires_at);

-- 2. Lightweight metadata check RPC (~80 bytes) so clients avoid re-downloading
--    the full app_content JSON blob (courses + base64 ads ~684 KB) when unchanged.
create or replace function public.get_app_content_meta(p_id text default 'main')
returns table (
  id text,
  updated_at timestamptz,
  courses_count integer,
  ads_count integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    a.updated_at,
    jsonb_array_length(coalesce(a.courses, '[]'::jsonb))::integer as courses_count,
    jsonb_array_length(coalesce(a.ads, '[]'::jsonb))::integer as ads_count
  from public.app_content a
  where a.id = coalesce(nullif(trim(p_id), ''), 'main')
    and auth.uid() is not null;
$$;

revoke all on function public.get_app_content_meta(text) from public, anon;
grant execute on function public.get_app_content_meta(text) to authenticated;

-- 3. Ensure safe defaults on normalized CMS tables so adding courses/lessons
--    with omitted optional metadata never fails NOT NULL constraints.
alter table public.courses
  alter column subtitle set default '',
  alter column badge set default '',
  alter column accent_from set default '#436180',
  alter column accent_to set default '#3c7074',
  alter column glow_color set default 'rgba(122, 162, 204, 0.2)',
  alter column icon_key set default 'owner-course',
  alter column tags set default '[]'::jsonb,
  alter column is_owner_created set default true;

alter table public.lessons
  alter column instructor set default 'Course Owner',
  alter column duration set default 'Not specified',
  alter column summary_letters set default '[]'::jsonb,
  alter column key_takeaways set default '[]'::jsonb,
  alter column is_owner_added set default true;

-- 4. Keep app_content.updated_at accurate on every update
create or replace function public.touch_app_content_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_app_content_updated_at on public.app_content;
create trigger touch_app_content_updated_at
before update on public.app_content
for each row execute function public.touch_app_content_updated_at();

notify pgrst, 'reload schema';
