-- Daily search inbox. Run once in the Supabase SQL Editor, after schema.sql.
--
-- The daily search agent can only ADD suggestions here, through add_to_inbox(), and only with
-- the passphrase you set at the bottom. It cannot read, change or delete anything.
-- The dashboard reads your inbox when you're signed in, adds the items, then deletes the rows.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.inbox (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  feed     text not null check (feed in ('tenders', 'leads', 'events')),
  item     jsonb not null check (jsonb_typeof(item) = 'object' and pg_column_size(item) < 8000),
  found_at timestamptz not null default now()
);

alter table public.inbox enable row level security;

drop policy if exists "own inbox: read" on public.inbox;
create policy "own inbox: read" on public.inbox
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own inbox: delete" on public.inbox;
create policy "own inbox: delete" on public.inbox
  for delete to authenticated using (auth.uid() = user_id);

grant select, delete on public.inbox to authenticated;

-- Passphrase hashes live in a schema the API never exposes.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.ingest_keys (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  key_hash text not null
);

create or replace function public.add_to_inbox(passphrase text, items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
  n   integer;
begin
  if length(coalesce(passphrase, '')) < 32 then
    raise exception 'not allowed';
  end if;

  select k.user_id into uid
  from private.ingest_keys k
  where k.key_hash = encode(extensions.digest(passphrase, 'sha256'), 'hex');

  if uid is null then
    raise exception 'not allowed';
  end if;

  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 100 then
    raise exception 'items must be a list of at most 100';
  end if;

  -- Stops a runaway agent from filling the database while you're away.
  if (select count(*) from public.inbox i where i.user_id = uid) >= 1000 then
    raise exception 'inbox is full; open the dashboard to empty it';
  end if;

  insert into public.inbox (user_id, feed, item)
  select uid, e ->> 'feed', e -> 'item'
  from jsonb_array_elements(items) e;

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.add_to_inbox(text, jsonb) from public;
grant execute on function public.add_to_inbox(text, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Set your passphrase. Replace both placeholders, then run just this statement.
-- Use a long random passphrase (64 characters is good). Running it again replaces the old one.
-- ---------------------------------------------------------------------------
-- insert into private.ingest_keys (user_id, key_hash)
-- select id, encode(extensions.digest('PASTE-YOUR-PASSPHRASE-HERE', 'sha256'), 'hex')
-- from auth.users
-- where email = 'YOUR-SIGN-IN-EMAIL'
-- on conflict (user_id) do update set key_hash = excluded.key_hash;
