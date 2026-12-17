# Durlin Command Center

A dark-mode business development dashboard for Durlin. It tracks government tenders, private leads in Kerala and networking events in one place.

- **Tenders:** filter by portal, domain and status, see deadline countdowns, DPIIT exemption, and a Prime Contractor Match tag for tenders worth pitching as a subcontractor.
- **Leads:** companies in Kochi, Trivandrum, Kozhikode and Thrissur showing buying signals, ranked by priority score.
- **Events:** upcoming mixers and vendor meets, each with a prep checklist.
- **KPI bar:** active tenders, tenders in subcontracting outreach, deadlines within 7 days, and scheduled meetings. Click a card to jump to the matching list.

It runs in your browser. Without signing in, data stays in that browser. Sign in with an email link to sync it across devices through Supabase.

## Run it

```powershell
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

```powershell
npm test
```

```powershell
npm run build
```

`npm run build` writes static files to `dist/`, which you can host anywhere.

## Your data

- Data is saved in **this browser on this machine** (localStorage key `durlin-cc:v1`). Once you sign in, it also syncs to your account.
- If two devices change things at the same time, the changes are merged record by record. When both change the same field, the later edit wins.
- **Sign out** saves your changes, then empties this browser. If they can't be saved, you stay signed in.
- Items the daily search finds are cleared from the inbox only after they're saved. Ones the dashboard can't read stay there, and you see how many.
- While signed in, **Clear all data** affects every signed-in device.
- The dashboard starts empty. It has no sample data: records marked `source: "sample"` (from older versions) are dropped when they are loaded, synced or imported.
- Saved to an iPhone home screen, it shows the Durlin "D" icon (`public/apple-touch-icon.png`).
- **Export** downloads a JSON backup. Importing that file into an empty dashboard restores it exactly.

## Importing research

Use **Import** to load `.json` or `.csv` files. Click the template links in the dialog to get the exact format. The full rules are in [the design doc, §8](docs/superpowers/specs/2026-12-10-command-center-design.md).

- **JSON:** `{ "tenders": [...], "leads": [...], "events": [...] }`
- **CSV:** one file per feed, recognised from its headers. Headers can be field names (`title`, `authority`…) or labels (`Tender Title`, `Issuing Authority`…).
- **Dates:** read day-first (`15/12/2026`) or as ISO. A date with no timezone is treated as IST. A tender deadline with no time is set to 17:00 IST.
- **Money:** `4500000`, `45 L`, `2.4 Cr` and `₹45,00,000` all work.

Before saving, you see a preview of what's new, updated, unchanged and skipped. Re-importing is safe:

- your statuses, notes, meeting times, checklists and attending flags are never overwritten
- blank fields in a file never clear saved values
- records you deleted are not added back
- links must be web addresses (`http` or `https`); rows with anything else are skipped

## Sync and hosting

- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`), and run `supabase/schema.sql` and `supabase/inbox.sql` once.
- `vercel.json` sends the security headers. If you move to another Supabase project, change its address under `connect-src` there, or the browser blocks sync. `npm run preview` uses the same headers.
- New sign-ups are controlled in Supabase under Authentication > Sign In / Providers. Turn them off once your own account exists.
