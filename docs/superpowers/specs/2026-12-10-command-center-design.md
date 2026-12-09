# Durlin Command Center — Design

Date: 2026-12-10 · Status: draft for approval

## 1. Intent

Durlin is an IT & AI startup in Kerala. The founder needs one screen to run business
development: find government tenders worth bidding on (or worth pitching to a prime
contractor as a technical subcontractor), track private companies showing buying signals,
and prepare for networking events where buyers and prime contractors turn up.

Today that research is scattered. Daily automated research scripts will produce JSON/CSV
files; the dashboard is where those land, get triaged and get worked.

Success: open it in the morning, see what's urgent (deadlines, meetings), import today's
research in one step, and move items through their status without losing earlier work.

## 2. Goals, non-goals, anti-goals

**Goals**
- Three feeds (Tenders, Leads, Events) plus a KPI bar, as specified in §5–§7.
- Works immediately with realistic Kerala mock data.
- Quick-add modal for manual entries; edit and delete existing entries.
- JSON/CSV import designed for daily automated research output; JSON export for backup.
- Data persists on this machine between sessions.

**Non-goals (for now)**
- No backend, login, sync, or sharing with co-founders. (Shared mode with a hosted DB is a
  later project; the storage layer is isolated so it can be swapped — §9.)
- No scraping or research inside the app. The app only consumes files.
- No email/WhatsApp sending, calendar integration, or notifications.
- Not mobile-first. Must be usable on a laptop (≥1280px) and not break on a tablet.

**Anti-goals (would be failure even if it "works")**
- A daily re-import that overwrites statuses, notes or checklists the founder set by hand.
- Mock data that reads as real claims about real private companies.
- A generic admin-template look. It should feel like a sharp, dense, modern SaaS tool.

## 3. Constraints

- Single user, single machine, browser storage only.
- Stack (founder's request): React, Tailwind CSS, Lucide icons. Dark slate/zinc theme with
  subtle cyan/emerald accents.
- Currency INR. Dates in IST (browser local time on the founder's machine).

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **Vite + React + Tailwind project** | Needs Node + terminal (already installed). Real build, real unit tests, storage module swappable for Supabase later. | **Chosen** |
| Single HTML file, React + Tailwind via CDN | Double-click to open, matches founder's other single-file projects; but in-browser JSX compile, Tailwind CDN not for real use, import logic hard to test, unwieldy at this size. | Rejected |
| Next.js / anything with a server | No backend needed yet; option 1 already leaves room for one. | Dropped |

## 5. Data model

All records share: `id` (string, generated if missing), `createdAt`, `updatedAt` (ISO),
`source` (`"sample" | "manual" | "import"`), `notes` (string, optional, **user-owned**).

Fields marked **(user-owned)** are never overwritten by an import of an existing record (§8.4).

### Tender
| Field | Type | Notes |
|---|---|---|
| `title` | string, required | Tender Title |
| `authority` | string, required | Issuing Authority |
| `portal` | enum, required | `Kerala e-Tenders`, `GeM`, `CPPP`, `KSUM` |
| `domain` | enum, required | `Application Maintenance`, `DevOps/Cloud Infrastructure`, `AI Automation`, `BI Dashboards` |
| `estimatedValue` | number (INR) or null | Displayed as ₹ lakh / ₹ crore (e.g. ₹45 L, ₹2.4 Cr); "Not disclosed" if null |
| `deadline` | ISO datetime, required | Bid submission deadline |
| `dpiitExemption` | boolean | Startup/DPIIT exemption (EMD/turnover/experience) available — Yes/No |
| `primeContractorMatch` | boolean | Flag: pitch as technical subcontractor rather than prime bidder |
| `primeContractors` | string, optional | Likely prime bidders to approach |
| `referenceNo` | string, optional | Portal tender ID; primary dedupe key |
| `url` | string, optional | Link to the portal listing |
| `status` | enum **(user-owned)** | `New`, `Subcontracting Outreach`, `Bidding`, `Passed`. Default `New` |

### Lead
| Field | Type | Notes |
|---|---|---|
| `company` | string, required | |
| `city` | enum, required | `Kochi`, `Trivandrum`, `Kozhikode`, `Thrissur` |
| `signalType` | enum, required | `DevOps/SRE Hiring`, `ERP Migration (Tally/Odoo)`, `Production Support Need`, `Cloud Migration`, `Other` |
| `signalDetail` | string, optional | e.g. "Posted 2 SRE roles on Naukri, 3 Dec" |
| `contactName`, `contactRole` | string, optional | Decision maker |
| `contactEmail`, `contactPhone`, `contactLinkedIn` | string, optional | |
| `priorityScore` | integer 0–100, required | Shown as a bar/pill: ≥75 high (cyan), 50–74 medium, <50 low |
| `outreachStatus` | enum **(user-owned)** | `Not Contacted`, `Contacted`, `Replied`, `Meeting Scheduled`, `Proposal Sent`, `Won`, `Lost`. Default `Not Contacted` |
| `meetingAt` | ISO datetime, optional **(user-owned)** | Set when status is Meeting Scheduled |

### Event
| Field | Type | Notes |
|---|---|---|
| `name` | string, required | |
| `date` | ISO datetime, required | Start |
| `endDate` | ISO datetime, optional | |
| `location` | string, required | e.g. "Technopark Phase III, Trivandrum" |
| `organizer` | string, optional | KSUM, TiE Kerala, CII Kerala, GTech, IT park, etc. |
| `targetAudience` | string, required | Who's there that matters (prime contractors, CIOs, SMB owners…) |
| `url` | string, optional | |
| `checklist` | array of `{ id, text, done }` **(user-owned `done` state)** | Prep Checklist. New events get a default checklist (§7) if none supplied |
| `attending` | boolean **(user-owned)** | Default false |

## 6. Screen layout

One page. Dark theme: background zinc-950, surfaces zinc-900, borders zinc-800, body text
zinc-300, headings zinc-50. Cyan-400 is the primary accent; emerald for positive states
(DPIIT Yes, Won); amber/red only for urgency.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ◆ Durlin  Command Center            [Import] [Export] [+ Quick Add]  [⋯] │
├───────────────────────────────────────────────────────────────────────────┤
│ Active Tenders  │ Subcontract Pitches │ Deadlines < 7d  │ Scheduled Mtgs  │
│      14         │        5            │      3  ▲       │      2          │
├───────────────────────────────────────────────────────────────────────────┤
│ [Tenders 14] [Leads 12] [Events 6]                     🔍 search…        │
│ Portal ▾  Domain ▾  Status ▾  ☐ Prime match only  ☐ DPIIT only           │
│ ───────────────────────────────────────────────────────────────────────── │
│ Title / Authority         Value    Deadline     DPIIT  Status     Tags   │
│ AMS for e-District portal ₹85 L    ⏱ 2d 4h      Yes    Bidding ▾  Prime  │
│ KSITM                                                                     │
│ …                                                                         │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Header:** wordmark, Import, Export, Quick Add (primary), overflow menu with
  "Reset to sample data" and "Clear all data" (both confirm first).
- **KPI bar:** four cards (§7). Clicking a card jumps to the relevant tab with a matching
  filter applied (e.g. Deadlines < 7d → Tenders tab, deadline filter on).
- **Tabs:** Tenders, Leads, Events, each with a count. One search box filters the
  current tab by text. Filters reset per tab; current tab and filters do not need to
  persist across reloads.
- **Tenders tab:** table, default sort by deadline ascending (closed ones last). Filters:
  portal, domain, status (multi-select), "Prime match only", "DPIIT only". Status is
  changeable inline from the row. Tags column shows "Prime Contractor Match".
- **Leads tab:** table, default sort by priority score descending. Filters: city, signal
  type, outreach status. Outreach status changeable inline; choosing "Meeting Scheduled"
  prompts for a date/time.
- **Events tab:** cards in date order (past events collapsed into a "Past" section).
  Each card shows name, date, location, organizer, audience, attending toggle, and the
  checklist with a progress count (e.g. 2/5); checklist items can be ticked, added and
  removed inline.
- **Row/card click** opens the same form as Quick Add, pre-filled, for editing, with Delete.
- **Empty states:** each tab shows a short line plus "Quick Add" and "Import" buttons.

## 7. Behaviour rules

**KPIs**
- *Total Active Tenders:* status ≠ `Passed` and deadline not yet passed.
- *Subcontracting Pitches Sent:* tenders with status `Subcontracting Outreach`.
- *Upcoming Deadlines (< 7 days):* active tenders with deadline within the next 7×24 h.
  Card turns amber when > 0.
- *Scheduled Meetings:* leads with status `Meeting Scheduled` and `meetingAt` in the future.

**Deadline countdown badge** (recomputed every minute)
- Passed → zinc "Closed"
- < 24 h → red "Xh Ym"
- ≤ 3 days → red "Xd Yh"
- ≤ 7 days → amber "Xd"
- else → neutral "Xd" with the date on hover

**Default event checklist:** Research attendee list · Prepare 30-sec pitch · Print/share
capability deck · Identify 3 people to meet · Follow up within 48 h.

**Validation:** required fields per §5; enums must match (case-insensitive on input,
stored canonical); priority 0–100; dates must parse.

## 8. Import / export

### 8.1 Entry point
Import button opens a dialog: drop zone / file picker (`.json`, `.csv`, multiple files
allowed), a "Download templates" link (one CSV template per feed plus a JSON example),
then a **preview step** before anything is saved.

**The app defines the format.** No research scripts exist yet; the downloadable templates
and §8.2–8.3a are the contract the scripts will be written against. Human-label header
aliases are a convenience for hand-made spreadsheets ("Decision Maker Contact" → `contactName`).

### 8.2 JSON format
```json
{
  "tenders": [ { "title": "...", "authority": "...", "portal": "GeM", ... } ],
  "leads":   [ ... ],
  "events":  [ ... ]
}
```
Any of the three keys may be missing. Field names as in §5 (camelCase). Event `checklist`
may be an array of strings or of `{ text, done }`.

### 8.3 CSV format
One file per feed. Feed is detected from headers (e.g. `title`+`portal` → tenders,
`company`+`city` → leads, `name`+`location` → events); if detection fails the preview asks
the user to pick the feed. Headers accept the camelCase keys or the human labels from the
spec ("Tender Title", "Issuing Authority", "Decision Maker Contact"…), case-insensitive.
Booleans accept yes/no/true/false/1/0. Checklist column: items separated by `|`.
Values: plain numbers in INR (also accept "45 L", "2.4 Cr").

### 8.3a Dates (both formats) *(Claude's call)*
- Accept ISO (`2026-12-15`, `2026-12-15T15:00`, with or without offset), `DD/MM/YYYY`,
  `DD-MM-YYYY`, `DD.MM.YYYY` (always day first, never US month-first), optionally followed by
  `HH:mm`, and `15 Dec 2026` style.
- No timezone given → IST (+05:30).
- Date with no time: tender deadlines → 17:00 IST; event dates → 00:00 IST (shown as
  date only).
- Event match on "same calendar date" uses the IST date.

### 8.4 Matching and merging
For each incoming record, find an existing one by, in order:
1. same `id`
2. Tenders: same `referenceNo`; else same normalized `title` + `authority`
3. Leads: same normalized `company` + `city`
4. Events: same normalized `name` + same calendar date

- **Match** → update research fields; **keep user-owned fields** (§5), including `notes`.
  If the incoming record has a user-owned field set and the existing one is still at
  default/empty, take the incoming value.
- **Missing, blank or `null` incoming field** → keep the stored value (never clears). A
  stale value is cleared by editing in the app. *(Claude's call.)*
- **Event checklist on a matched event** → incoming checklist is ignored; the stored list,
  with the founder's added/removed items and ticks, stays as is. *(Claude's call.)*
- **Deleted records stay deleted.** Deleting a record stores its match keys (§8.4 list) in
  a `deleted` list inside the storage value; incoming records matching a deleted key are
  counted as "skipped (deleted earlier)" in the preview, not re-added. "Clear all data" and
  "Reset to sample data" also clear this list. *(Claude's call.)*
- **No match** → add as new, `source: "import"`.
- **Invalid** (missing required field, bad enum, bad date) → skipped, with row number and
  reason shown.

Preview shows per feed: N new · N updated · N unchanged · N skipped (expandable reasons).
Confirm saves; Cancel saves nothing.

### 8.5 Export
"Export" downloads `durlin-command-center-YYYY-MM-DD.json` in the §8.2 format containing all
records with all fields. Re-importing an export onto empty data restores it exactly.

## 9. Storage

- Browser `localStorage`, one key `durlin-cc:v1`, value
  `{ version: 1, tenders, leads, events, deleted }` (`deleted`: match keys of deleted records, §8.4).
- All reads/writes go through one storage module so it can later be replaced by a hosted DB.
- First run (key absent): seed with sample data. "Clear all data" leaves it empty and does
  not re-seed; "Reset to sample data" re-seeds.

## 10. Sample data

- ~14 tenders across all four portals and domains; ~12 leads across the four cities;
  ~6 events (1–2 in the past).
- **Dates generated relative to today** so countdowns are always live (a few < 3 days,
  some < 7, some closed).
- Issuing authorities may be real Kerala public bodies (KSITM, Kerala Startup Mission,
  KSEB, KWA, Technopark, district administrations); tender titles plausible but invented.
- **Lead companies are fictional** (plausible Kerala names), with fictional contacts — no
  buying-signal claims about real private companies.
- Events modelled on real recurring formats (KSUM meetups, TiE Kerala, CII Kerala,
  Technopark/Infopark vendor meets) with invented specific dates.

## 11. Builder's calls (decided by Claude, open to correction)

- Location: `C:\Users\Aamir\Documents\Projects\durlin-command-center`, its own git repo.
- TypeScript, React, Vite, Tailwind CSS v4, `lucide-react`, `papaparse` for CSV parsing,
  Vitest for unit tests on import parsing/merging, KPI maths and countdown logic.
- No router, no state library; React state + the storage module.
- System font stack (Inter if available); tabular numerals in tables.

## 12. Left to the builder

Component structure, exact spacing and typography scale, animation (keep subtle), the
exact sample records, and how the edit form is presented (modal vs side drawer).

After build: a `/build-ui` polish pass on the finished UI, then a `/ponytail-review` pass.
