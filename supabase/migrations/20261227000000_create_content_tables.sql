-- Create Supabase content tables for Supabase-only app architecture
-- Primary JSON snapshot table used directly by the app (and realtime updates):
create table if not exists public.app_content (
  id text primary key,
  courses jsonb not null default '[]'::jsonb,
  ads jsonb not null default '[]'::jsonb,
  deleted_course_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Normalized tables mirroring the migrated Firebase Firestore collections:
create table if not exists public.courses (
  id text primary key,
  page_number integer not null,
  title text not null,
  subtitle text not null default '',
  description text,
  category text,
  level text,
  duration text,
  badge text not null default '',
  accent_from text not null default '',
  accent_to text not null default '',
  glow_color text not null default '',
  icon_key text not null default '',
  cover_image text,
  conclusion_notes text,
  tags jsonb not null default '[]'::jsonb,
  is_owner_created boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  position integer not null,
  title text not null,
  video_id text,
  video_url text,
  video_type text,
  instructor text not null default 'Course Owner',
  duration text not null default '',
  level text,
  summary_letters jsonb not null default '[]'::jsonb,
  key_takeaways jsonb not null default '[]'::jsonb,
  reference_app jsonb,
  is_owner_added boolean not null default false,
  added_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.ads (
  id text primary key,
  image_data text not null,
  target_link text not null,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists courses_page_number_idx on public.courses (page_number);
create index if not exists lessons_course_position_idx on public.lessons (course_id, position);

-- Enable Row Level Security
alter table public.app_content enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.ads enable row level security;

-- app_content policies: authenticated learners read; only owner writes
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

drop policy if exists "Owners delete app content" on public.app_content;
create policy "Owners delete app content"
  on public.app_content for delete
  to authenticated
  using (public.is_owner_user());

-- courses policies
drop policy if exists "Authenticated users read courses" on public.courses;
create policy "Authenticated users read courses"
  on public.courses for select
  to authenticated
  using (true);

drop policy if exists "Owners manage courses" on public.courses;
create policy "Owners manage courses"
  on public.courses for all
  to authenticated
  using (public.is_owner_user())
  with check (public.is_owner_user());

-- lessons policies
drop policy if exists "Authenticated users read lessons" on public.lessons;
create policy "Authenticated users read lessons"
  on public.lessons for select
  to authenticated
  using (true);

drop policy if exists "Owners manage lessons" on public.lessons;
create policy "Owners manage lessons"
  on public.lessons for all
  to authenticated
  using (public.is_owner_user())
  with check (public.is_owner_user());

-- ads policies
drop policy if exists "Authenticated users read ads" on public.ads;
create policy "Authenticated users read ads"
  on public.ads for select
  to authenticated
  using (true);

drop policy if exists "Owners manage ads" on public.ads;
create policy "Owners manage ads"
  on public.ads for all
  to authenticated
  using (public.is_owner_user())
  with check (public.is_owner_user());

-- Enable Realtime on app_content so updates propagate live to mobile devices
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'app_content'
     ) then
    alter publication supabase_realtime add table public.app_content;
  end if;
end $$;

notify pgrst, 'reload schema';
