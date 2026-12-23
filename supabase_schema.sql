-- Supabase SQL Editor එකේ මෙය සම්පූර්ණයෙන් Run කරන්න.
create table if not exists public.study_sessions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check (subject in ('Biology','Chemistry','Physics','General English','Other')),
 topic text,
 notes text,
 started_at timestamptz not null,
 ended_at timestamptz not null,
 duration_seconds integer not null check (duration_seconds > 0),
 created_at timestamptz not null default now()
);
create index if not exists study_sessions_user_date_idx on public.study_sessions(user_id, started_at desc);
create table if not exists public.study_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 daily_target integer not null default 180,
 weekly_target integer not null default 1260,
 updated_at timestamptz not null default now()
);
alter table public.study_sessions enable row level security;
alter table public.study_settings enable row level security;
create policy "Users manage own study sessions" on public.study_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own study settings" on public.study_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
