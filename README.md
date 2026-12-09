# Durlin Command Center

A dark-mode business development dashboard for Durlin. It tracks government tenders, private leads in Kerala and networking events in one place.

- **Tenders:** filter by portal, domain and status, see deadline countdowns, DPIIT exemption, and a Prime Contractor Match tag for tenders worth pitching as a subcontractor.
- **Leads:** companies in Kochi, Trivandrum, Kozhikode and Thrissur showing buying signals, ranked by priority score.
- **Events:** upcoming mixers and vendor meets, each with a prep checklist.
- **KPI bar:** active tenders, subcontracting pitches sent, deadlines within 7 days, and scheduled meetings. Click a card to jump to the matching list.

It runs entirely in your browser. There's no server and no login.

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

- Data is saved in **this browser on this machine** (localStorage key `durlin-cc:v1`). It doesn't sync to other devices.
- On first run the dashboard loads sample Kerala data. The lead companies and contacts are fictional. Use **⋯ → Clear all data** to start empty.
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
