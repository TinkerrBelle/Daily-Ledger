-- Run this once in your Supabase project's SQL Editor
-- (Dashboard -> SQL Editor -> New query -> paste -> Run)

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null,
  amount numeric not null default 0,
  created_at timestamptz not null default now(),
  unique(user_id, entry_date),
  check (entry_date <= current_date)
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  target numeric not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table entries enable row level security;
alter table goals enable row level security;

-- These policies restrict every row to the signed-in user that owns it,
-- so the data is private to your account rather than open to anyone
-- holding the site's anon key.

create policy "select own entries" on entries for select using (auth.uid() = user_id);
create policy "insert own entries" on entries for insert with check (auth.uid() = user_id);
create policy "update own entries" on entries for update using (auth.uid() = user_id);
create policy "delete own entries" on entries for delete using (auth.uid() = user_id);

create policy "select own goals" on goals for select using (auth.uid() = user_id);
create policy "insert own goals" on goals for insert with check (auth.uid() = user_id);
create policy "update own goals" on goals for update using (auth.uid() = user_id);
create policy "delete own goals" on goals for delete using (auth.uid() = user_id);
