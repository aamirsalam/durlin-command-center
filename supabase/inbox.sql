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

-- Same rules as companyNames() in src/lib/import/merge.ts.
create or replace function private.bare_company(s text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  w text[];
  legal text[] := array['p','pvt','private','ltd','limited','llp','inc','co','corp'];
begin
  w := array_remove(regexp_split_to_array(lower(replace(coalesce(s, ''), '&', ' and ')), '[^[:alnum:]]+'), '');
  while coalesce(array_length(w, 1), 0) > 1 and w[array_length(w, 1)] = any (legal) loop
    w := w[1:array_length(w, 1) - 1];
  end loop;
  return coalesce(array_to_string(w, ' '), '');
end;
$$;

create or replace function private.company_names(c text)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct n), '{}')
  from (
    select private.bare_company(regexp_replace(coalesce(c, ''), '\([^)]*\)', ' ', 'g')) as n
    union all
    select b from (
      select private.bare_company(m[1]) as b
      from regexp_matches(coalesce(c, ''), '\(([^)]*)\)', 'g') as m
    ) x
    where b <> '' and position(' ' in b) = 0
      and not b = any (array['p','pvt','private','ltd','limited','llp','inc','co','corp'])
  ) s
  where length(n) >= 3;
$$;

revoke all on function private.bare_company(text) from public;
revoke all on function private.company_names(text) from public;

-- The daily search agent can't re-add a company that is already a lead, was deleted,
-- or is waiting in the inbox, under another suffix, city or short name. Returns how many were stored.
create or replace function public.add_to_inbox(passphrase text, items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid;
  n     integer := 0;
  e     jsonb;
  names text[];
  known text[];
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

  known := array(
    select unnest(private.company_names(l ->> 'company'))
    from public.dashboards d, jsonb_array_elements(coalesce(d.data -> 'leads', '[]')) l
    where d.user_id = uid
    union
    select substr(k, 10)
    from public.dashboards d, jsonb_array_elements_text(coalesce(d.data -> 'deleted', '[]')) k
    where d.user_id = uid and k like 'leads:co:%'
    union
    select unnest(private.company_names(substring(k from '^leads:cc:(.*)\|[^|]*$')))
    from public.dashboards d, jsonb_array_elements_text(coalesce(d.data -> 'deleted', '[]')) k
    where d.user_id = uid and k like 'leads:cc:%'
    union
    select unnest(private.company_names(i.item ->> 'company'))
    from public.inbox i
    where i.user_id = uid and i.feed = 'leads'
  );

  for e in select value from jsonb_array_elements(items) loop
    if e ->> 'feed' = 'leads' then
      names := private.company_names(e -> 'item' ->> 'company');
      if names && known then
        continue;
      end if;
      known := known || names;
    end if;
    insert into public.inbox (user_id, feed, item) values (uid, e ->> 'feed', e -> 'item');
    n := n + 1;
  end loop;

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
