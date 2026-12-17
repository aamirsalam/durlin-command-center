-- Daily tender fetch: scheduler and storage for supabase/functions/fetch-tenders. Run once, after inbox.sql.
-- To stop it: select cron.unschedule('fetch-tenders');
-- To see what happened: select * from private.tender_fetch_runs order by id desc limit 20;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Tenders already handled, so each is sent once even after the dashboard empties the inbox.
create table if not exists private.tender_seen (
  ref     text primary key,
  seen_at timestamptz not null default now()
);

create table if not exists private.tender_fetch_runs (
  id     bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  report jsonb not null
);

-- Password between the scheduler and the function. Made here and kept in Vault; nobody needs to see it.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'tender_fetch_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'tender_fetch_key');
  end if;
end $$;

-- Accepts the scheduler's password, or the inbox passphrase (used by scripts/gem-daily.ts on the PC).
create or replace function private.check_tender_fetch_key(key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(key, '')) < 32 or not (
    exists (select 1 from vault.decrypted_secrets s where s.name = 'tender_fetch_key' and s.decrypted_secret = key)
    or exists (select 1 from private.ingest_keys k where k.key_hash = encode(extensions.digest(key, 'sha256'), 'hex'))
  ) then
    raise exception 'not allowed';
  end if;
end $$;

-- Which of these tenders are new: not handled before, not in the inbox, not on the dashboard.
create or replace function public.tender_fetch_new(key text, refs text[])
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_tender_fetch_key(key);
  return coalesce((
    select array_agg(r) from unnest(refs) r
    where not exists (select 1 from private.tender_seen s where s.ref = r)
      and not exists (select 1 from public.inbox i where i.item ->> 'referenceNo' = r)
      and not exists (
        select 1 from public.dashboards d, jsonb_array_elements(d.data -> 'tenders') t
        where t ->> 'referenceNo' = r
      )
  ), '{}');
end $$;

create or replace function public.tender_fetch_save(key text, refs text[], items jsonb, report jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
begin
  perform private.check_tender_fetch_key(key);
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 100 or cardinality(refs) > 200 then
    raise exception 'too many items';
  end if;
  select k.user_id into strict uid from private.ingest_keys k;

  if (select count(*) from public.inbox i where i.user_id = uid) >= 1000 then
    raise exception 'inbox is full; open the dashboard to empty it';
  end if;

  insert into public.inbox (user_id, feed, item)
  select uid, 'tenders', e from jsonb_array_elements(items) e
  -- Two steps can overlap and find the same tender.
  where not exists (select 1 from private.tender_seen s where s.ref = e ->> 'referenceNo');

  insert into private.tender_seen (ref) select distinct unnest(refs) on conflict do nothing;
  insert into private.tender_fetch_runs (report) values (tender_fetch_save.report);
  delete from private.tender_fetch_runs where ran_at < now() - interval '60 days';
end $$;

-- Sources that already worked today (India time), so the PC only repeats what failed online.
create or replace function public.tender_fetch_done(key text)
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_tender_fetch_key(key);
  return coalesce((
    select array_agg(distinct r.report ->> 'source') from private.tender_fetch_runs r
    where r.report ->> 'error' is null
      and (r.ran_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
  ), '{}');
end $$;

-- The PC calls these without signing in, like add_to_inbox(). Each one checks the key first.
revoke all on function public.tender_fetch_new(text, text[]) from public;
revoke all on function public.tender_fetch_save(text, text[], jsonb, jsonb) from public;
revoke all on function public.tender_fetch_done(text) from public;
grant execute on function public.tender_fetch_new(text, text[]) to anon, service_role;
grant execute on function public.tender_fetch_save(text, text[], jsonb, jsonb) to anon, service_role;
grant execute on function public.tender_fetch_done(text) to anon, service_role;

create or replace function private.run_tender_fetch(step integer, dry boolean default false)
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://alzmtxhjhcyrkackvask.supabase.co/functions/v1/fetch-tenders',
    body := jsonb_build_object('step', step, 'dry', dry),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-region', 'ap-south-1',
      'x-fetch-key', (select decrypted_secret from vault.decrypted_secrets where name = 'tender_fetch_key')
    ),
    timeout_milliseconds := 140000
  )
  -- Steps 0-21 are GeM. After two failures in a row, leave GeM alone; the PC covers the rest.
  where step > 21 or dry or 2 > (
    select count(*) from (
      select r.report from private.tender_fetch_runs r
      where r.report ->> 'source' like 'GeM:%' and r.ran_at > now() - interval '1 hour'
      order by r.id desc limit 2
    ) last where last.report ->> 'error' is not null
  );
$$;
revoke all on function private.run_tender_fetch(integer, boolean) from public, anon, authenticated;
revoke all on function private.check_tender_fetch_key(text) from public, anon, authenticated;

-- 24 steps, one a minute from 06:30 to 06:53 India time (01:00 UTC), before the 7 am search.
-- GeM drops most connections from this server, so expect steps 0-21 to fail often. The PC then covers them.
select cron.schedule('fetch-tenders', '0-23 1 * * *',
  $$select private.run_tender_fetch(extract(minute from now())::integer)$$);
