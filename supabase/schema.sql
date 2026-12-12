-- Durlin Command Center: one row per signed-in user holding their whole dashboard.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table if not exists public.dashboards (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Newer Supabase projects don't grant table access to API roles automatically.
-- Signed-in users get read and write; row level security below limits them to their own row.
grant select, insert, update on public.dashboards to authenticated;

-- Row level security: each user can only read and write their own row.
alter table public.dashboards enable row level security;

drop policy if exists "own row: read" on public.dashboards;
create policy "own row: read" on public.dashboards
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own row: insert" on public.dashboards;
create policy "own row: insert" on public.dashboards
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "own row: update" on public.dashboards;
create policy "own row: update" on public.dashboards
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
