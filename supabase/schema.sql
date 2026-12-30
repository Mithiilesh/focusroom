-- FocusRoom Multi-User Schema for Supabase (PostgreSQL)
-- Run this SQL in your Supabase project's SQL Editor.
-- Stores ONLY study statistics, planner items, notes, and preferences.
-- Webcam frames, images, and video are NEVER uploaded or stored.

create table if not exists public.focusroom_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.focusroom_user_state enable row level security;

-- Users can only read their own study environment
drop policy if exists "Users read own focusroom state" on public.focusroom_user_state;
create policy "Users read own focusroom state"
  on public.focusroom_user_state
  for select
  using (auth.uid() = user_id);

-- Users can only insert their own study environment
drop policy if exists "Users insert own focusroom state" on public.focusroom_user_state;
create policy "Users insert own focusroom state"
  on public.focusroom_user_state
  for insert
  with check (auth.uid() = user_id);

-- Users can only update their own study environment
drop policy if exists "Users update own focusroom state" on public.focusroom_user_state;
create policy "Users update own focusroom state"
  on public.focusroom_user_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Users can only delete their own study environment
drop policy if exists "Users delete own focusroom state" on public.focusroom_user_state;
create policy "Users delete own focusroom state"
  on public.focusroom_user_state
  for delete
  using (auth.uid() = user_id);
