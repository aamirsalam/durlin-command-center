# Notes for Claude Code

Durlin Command Center: Durlin's business development dashboard (tenders, leads, events). Read `README.md` for
how it works and `docs/` for the design brief, the daily search agent and finding bid winners.

## Work log and handoff (updated 21 Dec 2026)

Written so a fresh Claude session (chat or Claude Code) knows what happened in Aamir's Claude Duet sessions.

### Where things live
- App: Vite + React + TypeScript, `npm test`, `npm run build`. Live at https://durlin-command-center.vercel.app.
- Hosting: Vercel project `durlin-command-center`. It is NOT linked to this GitHub repo, so a push does not deploy.
  Production is deployed by hand (Vercel CLI from Aamir's laptop, or a Claude session through the Vercel tools),
  only after the build passes. Before you deploy, note the current production deployment so it can be rolled back.
  21 Dec production: `dpl_4V4YmpEyg8tL1Mwgs4nBrMvDYtHY`; the one before it: `dpl_3da8Y4rAHPFWyT3hFG4AmMCM4ZqN`.
- Data: Supabase (project in `vercel.json` connect-src). Everything is one jsonb row per user in `public.dashboards`
  (`data` holds leads, tenders, events and the deleted-record tombstones). Backups taken before data changes are
  in schema `private_backup` (`dashboards_20261220`, `dashboards_20261221`).
- Writers into the inbox: the `fetch-tenders` edge function on a pg_cron schedule (GeM tenders, deduped by
  reference number via `private.tender_seen`), Aamir's PC script (`scripts/gem-daily.*`), and the daily search
  agent calling the `add_to_inbox` RPC (`supabase/inbox.sql`, see `docs/daily-search-agent.md`).
- Source of truth is this repo since 21 Dec 2026. Before that the code lived only on Aamir's laptop.

### What changed recently and why
- 20 Dec: merged duplicate leads (26 down to 21: the same company added under different names) and removed a test
  note, after a backup. Added a short "Background (20 Dec 2026)" block to each lead's notes. Done in the data, not in code.
- 21 Dec, commit 8efa2b9 (on production): motion polish (tab indicator slides, KPI numbers count up, KPI cards
  press, prep bar grows and draws a tick, reduced motion respected). AI-slop design check scored 0 of 20.
  Leads now also match by bare company name (`leads:co:` keys; legal suffixes and bracketed short names stripped),
  so "X Pvt Ltd" in another city doesn't come in as a new lead. Deleted companies stay deleted under name variants.
- 21 Dec, commit e92912a (SQL only, no redeploy): `add_to_inbox` skips leads whose company already exists, was
  deleted, or is waiting in the inbox, and repeats within one call. It returns the number stored.
- 21 Dec, commit dcf2613 ("Log repeat-company leads as numbered wins"): Aamir decided that when a company already on the dashboard comes in
  with new work, it should not be skipped. It goes on the existing lead as numbered entries labelled Win 1, Win 2,
  Win 3 (each with date, source and signal), the lead's updatedAt is bumped so it rises to the top, and the
  original notes stay as the notes field. Deleted companies stay blocked. It was being shipped to production as this note was written; check the live
  deployment matches main.

### Still open
- Held back on purpose (they change how deleting works, ask Aamir first): undo on delete, stacked toasts.
- The repo is public. Aamir was advised to make it private.
- Signed-in data on production was not checked by Claude (not his account); he checks it himself.

### Rules for working here
- Never commit `.env`, keys, the lead agent passphrase or lead data. This repo may be public.
- Back up `public.dashboards` into `private_backup` before any data change, and don't touch existing leads unless asked.
- Don't deploy to production without Aamir's go-ahead.
