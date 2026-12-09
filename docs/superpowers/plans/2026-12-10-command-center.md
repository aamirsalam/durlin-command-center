# Durlin Command Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local, single-user, dark-mode React dashboard that tracks Durlin's tenders, leads and events, with KPIs, quick-add/edit, and a safe JSON/CSV import.

**Architecture:** Vite SPA. All domain logic (dates, money, KPIs, import parse/normalize/merge, storage) lives in pure, unit-tested modules under `src/lib`. A single reducer in `src/state` owns the store and persists it through `src/lib/storage.ts` (the only module that touches `localStorage`, so it can later be swapped for a hosted DB). Components under `src/components` render and dispatch.

**Tech Stack:** TypeScript, React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `papaparse`, Vitest + `@testing-library/react` + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-10-command-center-design.md` — read it alongside this plan; § references below point into it.

## Global Constraints

- Single user, browser storage only: `localStorage` key `durlin-cc:v1`, value `{ version: 1, tenders, leads, events, deleted }`.
- No backend, router, or state library. No dependencies beyond those in Tech Stack.
- Theme: background zinc-950, surfaces zinc-900, borders zinc-800, body text zinc-300, headings zinc-50; primary accent cyan-400; emerald for positive (DPIIT Yes, Won); amber/red only for urgency.
- Currency INR, display ₹ lakh/crore; "Not disclosed" for null value.
- Dates: stored as UTC ISO strings (`Date#toISOString()`); input with no timezone = IST (+05:30); day-first numeric dates, never month-first; date-only tender deadline = 17:00 IST, date-only event = 00:00 IST.
- Enums exactly as spec §5 (portal, domain, status, city, signalType, outreachStatus).
- User-owned fields (never overwritten by import of an existing record): tender `status`; lead `outreachStatus`, `meetingAt`; event `checklist`, `attending`; every record's `notes`.
- Sample lead companies and contacts are fictional; tender authorities may be real Kerala public bodies.
- Usable at ≥1280px wide; must not break at 768px.

## Review Focus

1. **Excel-saved CSV** (UTF-8 BOM, CRLF line endings, quoted commas in titles) → headers still detected, values intact. Test in Task 4.
2. **Same record twice in one import** (or in two files of one import) → one record, counted once as added then as updated/unchanged, never duplicated. Test in Task 5.
3. **Corrupt `localStorage` value** (hand-edited, truncated) → app loads empty with a visible warning and the raw value backed up to `durlin-cc:v1:corrupt-<timestamp>`; it is never silently replaced by sample data. Test in Task 3.
4. **`localStorage` full or blocked** → save failure surfaces as a visible error; in-memory state stays as the user left it. Test in Task 3 (storage) and Task 6 (reducer/hook reports it).
5. **Indian-format money typed in Quick Add** (`₹45,00,000`, `45 L`, `2.4cr`) → parsed to the right INR number; garbage is a validation error, not `NaN` saved. Test in Task 2.

---

## File Structure

```
src/
  main.tsx, App.tsx, index.css          app entry, layout, Tailwind import
  types.ts                              enums (as const arrays), Tender/Lead/EventItem/Store, Feed
  lib/money.ts                          formatINR, parseINR
  lib/dates.ts                          parseDate, countdown
  lib/kpis.ts                           computeKpis
  lib/storage.ts                        loadStore, saveStore, emptyStore, STORAGE_KEY
  lib/sampleData.ts                     buildSampleData(now)
  lib/text.ts                           norm (normalize text for matching)
  lib/import/parse.ts                   parseFiles → raw rows per feed (JSON/CSV, feed detection, header aliases)
  lib/import/normalize.ts               normalizeRow per feed → valid partial record or skip reason
  lib/import/merge.ts                   matchKeys, mergeImport
  lib/import/templates.ts               CSV templates + JSON example strings
  lib/download.ts                       downloadText(filename, text, mime)
  state/store.ts                        storeReducer + actions
  state/useStore.ts                     hook wiring reducer to storage
  components/ui/                        Modal, ConfirmDialog, Select, MultiSelect, Badge, Toast
  components/Header.tsx, KpiBar.tsx, FeedTabs.tsx
  components/CountdownBadge.tsx
  components/tenders/TendersTab.tsx
  components/leads/LeadsTab.tsx
  components/events/EventsTab.tsx, EventCard.tsx
  components/RecordForm.tsx             quick add + edit for all three feeds
  components/ImportDialog.tsx
tests mirror src paths: src/**/*.test.ts(x)
```

---

### Task 1: Scaffold, types, test harness

**Files:**
- Create: project via Vite `react-ts` template in the repo root (keep existing `docs/`), `src/types.ts`, `src/types.test.ts`
- Modify: `vite.config.ts` (add `@tailwindcss/vite`, Vitest `environment: 'jsdom'`, `setupFiles`), `src/index.css` (`@import "tailwindcss";`), `package.json` scripts (`test`: `vitest run`)

**Interfaces:**
- Produces (`src/types.ts`):
  - `PORTALS`, `DOMAINS`, `TENDER_STATUSES`, `CITIES`, `SIGNAL_TYPES`, `OUTREACH_STATUSES` as `readonly` string arrays with the exact spec §5 values, and matching union types `Portal`, `Domain`, `TenderStatus`, `City`, `SignalType`, `OutreachStatus`.
  - `type Feed = 'tenders' | 'leads' | 'events'`
  - `interface Base { id: string; createdAt: string; updatedAt: string; source: 'sample'|'manual'|'import'; notes?: string }`
  - `interface Tender extends Base { title; authority; portal: Portal; domain: Domain; estimatedValue: number|null; deadline: string; dpiitExemption: boolean; primeContractorMatch: boolean; primeContractors?; referenceNo?; url?; status: TenderStatus }`
  - `interface Lead extends Base { company; city: City; signalType: SignalType; signalDetail?; contactName?; contactRole?; contactEmail?; contactPhone?; contactLinkedIn?; priorityScore: number; outreachStatus: OutreachStatus; meetingAt?: string }`
  - `interface ChecklistItem { id: string; text: string; done: boolean }`
  - `interface EventItem extends Base { name; date: string; endDate?; location; organizer?; targetAudience; url?; checklist: ChecklistItem[]; attending: boolean }`
  - `interface Store { version: 1; tenders: Tender[]; leads: Lead[]; events: EventItem[]; deleted: string[] }`
  - `const USER_OWNED: Record<Feed, string[]>` = tenders `['status','notes']`, leads `['outreachStatus','meetingAt','notes']`, events `['checklist','attending','notes']`
  - `const DEFAULT_CHECKLIST` = the five items from spec §7, in order.

- [ ] **Step 1:** `npm create vite@latest . -- --template react-ts` (answer "ignore files and continue" for the non-empty dir), then `npm i lucide-react papaparse` and `npm i -D tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/jest-dom @types/papaparse`. Delete the template's demo CSS/assets.
- [ ] **Step 2: Write the failing test** `src/types.test.ts`:
  ```ts
  test('enums match spec', () => {
    expect(PORTALS).toEqual(['Kerala e-Tenders','GeM','CPPP','KSUM'])
    expect(TENDER_STATUSES).toEqual(['New','Subcontracting Outreach','Bidding','Passed'])
    expect(OUTREACH_STATUSES).toEqual(['Not Contacted','Contacted','Replied','Meeting Scheduled','Proposal Sent','Won','Lost'])
    expect(DEFAULT_CHECKLIST).toHaveLength(5)
  })
  ```
- [ ] **Step 3:** `npm test` → FAIL (module missing).
- [ ] **Step 4:** Implement `src/types.ts` per Interfaces. Configure Tailwind and Vitest. `App.tsx` renders a zinc-950 page with "Durlin Command Center".
- [ ] **Step 5:** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 6:** Add `.gitignore` (template's, plus `dist`), commit `chore: scaffold vite react tailwind app with domain types`.

---

### Task 2: Money and dates

**Files:**
- Create: `src/lib/money.ts`, `src/lib/dates.ts`, `src/lib/money.test.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces:
  - `formatINR(value: number | null): string`
  - `parseINR(input: string | number | null | undefined): number | null` — `null` for empty/blank; `NaN` for unparsable (callers check `Number.isNaN`).
  - `parseDate(input: string, kind: 'deadline' | 'event'): string | null` — UTC ISO string or `null` if invalid.
  - `countdown(deadlineIso: string, now: Date): { label: string; tone: 'closed' | 'red' | 'amber' | 'neutral' }`

- [ ] **Step 1: Write failing tests**
  ```ts
  // money
  expect(formatINR(null)).toBe('Not disclosed')
  expect(formatINR(85000)).toBe('₹85,000')
  expect(formatINR(4500000)).toBe('₹45 L')
  expect(formatINR(4550000)).toBe('₹45.5 L')
  expect(formatINR(24000000)).toBe('₹2.4 Cr')
  expect(parseINR('45 L')).toBe(4500000)
  expect(parseINR('2.4cr')).toBe(24000000)
  expect(parseINR('₹45,00,000')).toBe(4500000)
  expect(parseINR(4500000)).toBe(4500000)
  expect(parseINR('  ')).toBeNull()
  expect(parseINR('abc')).toBeNaN()
  // dates
  expect(parseDate('15/12/2026','deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('15/12/2026','event')).toBe('2026-12-14T18:30:00.000Z')
  expect(parseDate('15-12-2026 14:30','deadline')).toBe('2026-12-15T09:00:00.000Z')
  expect(parseDate('15.12.2026','deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('2026-12-15','deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('2026-12-15T15:00','deadline')).toBe('2026-12-15T09:30:00.000Z')
  expect(parseDate('2026-12-15T15:00Z','deadline')).toBe('2026-12-15T15:00:00.000Z')
  expect(parseDate('15 Dec 2026','deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('12/31/2026','deadline')).toBeNull()
  expect(parseDate('31/02/2026','deadline')).toBeNull()
  const now = new Date('2026-12-10T00:00:00Z')
  expect(countdown('2026-12-09T23:00:00Z', now)).toEqual({ label: 'Closed', tone: 'closed' })
  expect(countdown('2026-12-10T05:20:00Z', now)).toEqual({ label: '5h 20m', tone: 'red' })
  expect(countdown('2026-12-12T04:00:00Z', now)).toEqual({ label: '2d 4h', tone: 'red' })
  expect(countdown('2026-12-15T06:00:00Z', now)).toEqual({ label: '5d', tone: 'amber' })
  expect(countdown('2026-12-22T00:00:00Z', now)).toEqual({ label: '12d', tone: 'neutral' })
  ```
- [ ] **Step 2:** `npm test -- src/lib` → FAIL.
- [ ] **Step 3:** Implement. Rules: lakh = 1e5, crore = 1e7; ≥1 Cr → Cr, ≥1 L → L, both one decimal with trailing `.0` dropped; below 1 L → `toLocaleString('en-IN')`. `parseDate` uses explicit regexes (no `new Date(string)` for non-ISO input) and rejects impossible calendar dates by round-tripping. Countdown thresholds: <24 h → `Xh Ym` red; ≤72 h → `Xd Yh` red; ≤7×24 h → `Xd` amber; else `Xd` neutral; days floored.
- [ ] **Step 4:** `npm test -- src/lib` → PASS.
- [ ] **Step 5:** Commit `feat: INR formatting/parsing and IST-aware date parsing with countdown`.

---

### Task 3: Storage, sample data, KPIs

**Files:**
- Create: `src/lib/storage.ts`, `src/lib/sampleData.ts`, `src/lib/kpis.ts`, tests for each.

**Interfaces:**
- Consumes: `Store`, enums (Task 1); `parseDate` not needed — sample builds ISO from `now`.
- Produces:
  - `STORAGE_KEY = 'durlin-cc:v1'`
  - `emptyStore(): Store`
  - `loadStore(storage: Storage, now: Date): { store: Store; warning?: string }`
  - `saveStore(storage: Storage, store: Store): boolean` — `false` if `setItem` throws.
  - `buildSampleData(now: Date): Store` — 14 tenders, 12 leads, 6 events, `source: 'sample'`, `deleted: []`.
  - `computeKpis(store: Store, now: Date): { activeTenders: number; pitchesSent: number; deadlinesUnder7d: number; scheduledMeetings: number }`

- [ ] **Step 1: Write failing tests**
  - `loadStore` with empty fake storage → returns `buildSampleData(now)` shape (14/12/6), no warning.
  - `loadStore` with `'{"version":1,"tenders":[],"leads":[],"events":[],"deleted":[]}'` → that store.
  - `loadStore` with `'{not json'` → `emptyStore()`, `warning` truthy, and the fake storage now has a key starting `durlin-cc:v1:corrupt-` holding `'{not json'`; `durlin-cc:v1` itself is untouched.
  - `saveStore` with a storage whose `setItem` throws → returns `false`.
  - `buildSampleData(now)`: every enum value of portal, domain and city appears at least once; at least 2 tenders have deadline within 72 h of `now`, at least 2 more within 7 d, at least 2 already passed; at least 1 event in the past; at least 2 tenders have `primeContractorMatch: true`; at least 1 lead is `Meeting Scheduled` with future `meetingAt`.
  - `computeKpis` on a hand-built store at `now = 2026-12-10T00:00Z`: tenders `[New, deadline +3d]`, `[Subcontracting Outreach, +10d]`, `[Bidding, -1d]`, `[Passed, +2d]`; leads `[Meeting Scheduled, meetingAt +1d]`, `[Meeting Scheduled, meetingAt -1d]` → `{ activeTenders: 2, pitchesSent: 1, deadlinesUnder7d: 1, scheduledMeetings: 1 }`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement per spec §7 KPI rules and §9–§10. Sample dates are offsets from `now` (hours/days). Use real Kerala authorities for tenders (KSITM, Kerala Startup Mission, KSEB, Kerala Water Authority, Technopark, district collectorates), invented tender titles; fictional lead companies spread across the four cities with plausible signals; events modelled on KSUM meetups, TiE Kerala, CII Kerala, Technopark/Infopark vendor meets, each with `DEFAULT_CHECKLIST` (some items ticked).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: localStorage persistence, Kerala sample data, KPI calculations`.

---

### Task 4: Import parsing and normalization

**Files:**
- Create: `src/lib/text.ts`, `src/lib/import/parse.ts`, `src/lib/import/normalize.ts`, `src/lib/import/templates.ts`, tests for parse and normalize.

**Interfaces:**
- Consumes: enums, `parseINR`, `parseDate`, `DEFAULT_CHECKLIST`.
- Produces:
  - `norm(s: string): string` — lowercase, trim, collapse internal whitespace.
  - `type RawRow = Record<string, unknown>`
  - `interface ParsedBatch { file: string; feed: Feed | null; rows: RawRow[]; error?: string }` — `feed: null` means detection failed and the UI must ask.
  - `parseFile(name: string, text: string): ParsedBatch[]` — JSON yields up to three batches (one per present key); CSV yields one. Header keys are mapped to canonical camelCase field names via an alias table (camelCase keys and spec human labels, case-insensitive, e.g. `Tender Title`→`title`, `Issuing Authority`→`authority`, `Estimated Value`→`estimatedValue`, `DPIIT/Startup Exemption`→`dpiitExemption`, `Action Status`→`status`, `Prime Contractor Match`→`primeContractorMatch`, `Company Name`→`company`, `Signal Type`→`signalType`, `Decision Maker Contact`→`contactName`, `Priority Score`→`priorityScore`, `Outreach Status`→`outreachStatus`, `Event Name`→`name`, `Target Audience`→`targetAudience`, `Prep Checklist`→`checklist`).
  - `type Normalized<T> = { ok: true; record: Partial<T> } | { ok: false; row: number; reason: string }`
  - `normalizeRow(feed: Feed, raw: RawRow, row: number): Normalized<Tender | Lead | EventItem>` — output contains only fields present and non-blank in input (missing ⇒ key absent, per spec §8.4). Enums matched case-insensitively and returned canonical. Booleans accept yes/no/true/false/1/0. `checklist` accepts `string[]`, `{text,done}[]`, or a `|`-separated string → `ChecklistItem[]` with generated ids. `id`, `createdAt`, `updatedAt`, `source`, and checklist item ids/`done` pass through when present (so an export re-imports exactly, spec §8.5).
  - `TEMPLATES: { tendersCsv: string; leadsCsv: string; eventsCsv: string; exampleJson: string }` — CSV header row with canonical keys plus one example row each.

- [ ] **Step 1: Write failing tests**
  - `parseFile('t.csv', '﻿Tender Title,Issuing Authority,Portal,Domain,Deadline\r\n"AMS, e-District",KSITM,gem,BI Dashboards,15/12/2026\r\n')` → one batch, `feed: 'tenders'`, `rows[0]` has `title: 'AMS, e-District'` and `authority: 'KSITM'`. (Review Focus 1)
  - CSV with headers `company,city,signalType` → `feed: 'leads'`; headers `foo,bar` → `feed: null`.
  - `parseFile('d.json', JSON.stringify({ tenders: [{}], events: [{}] }))` → two batches, feeds `tenders` and `events`. Invalid JSON → one batch with `error` set.
  - `normalizeRow('tenders', { title:'X', authority:'KSITM', portal:'gem', domain:'bi dashboards', deadline:'15/12/2026', estimatedValue:'45 L', dpiitExemption:'Yes' }, 2)` → ok, `portal: 'GeM'`, `domain: 'BI Dashboards'`, `deadline: '2026-12-15T11:30:00.000Z'`, `estimatedValue: 4500000`, `dpiitExemption: true`, and **no** `status` key.
  - Missing `authority` → `{ ok:false, row:2, reason }` with reason mentioning `authority`. Bad portal `'eProc'` → not ok, reason mentions `portal`. `priorityScore: '140'` → not ok.
  - Lead row with `contactEmail: ''` → result has no `contactEmail` key.
  - Event `checklist: 'Deck|Pitch'` → two items `{ text:'Deck', done:false }`, `{ text:'Pitch', done:false }`.
- [ ] **Step 2:** `npm test -- src/lib/import` → FAIL.
- [ ] **Step 3:** Implement with `Papa.parse(text, { header: true, skipEmptyLines: 'greedy', transformHeader })`; strip BOM before parsing. Feed detection: `title`+`portal` → tenders, `company`+`city` → leads, `name`+`location` → events.
- [ ] **Step 4:** `npm test -- src/lib/import` → PASS.
- [ ] **Step 5:** Commit `feat: JSON/CSV import parsing and normalization`.

---

### Task 5: Import merge with user-owned fields and deletions

**Files:**
- Create: `src/lib/import/merge.ts`, `src/lib/import/merge.test.ts`

**Interfaces:**
- Consumes: `Store`, `USER_OWNED`, `DEFAULT_CHECKLIST`, `norm`, `Normalized`.
- Produces:
  - `matchKeys(feed: Feed, rec: Partial<Tender|Lead|EventItem>): string[]` — in spec §8.4 order: `${feed}:id:${id}`; tenders `tenders:ref:${norm(referenceNo)}`, `tenders:ta:${norm(title)}|${norm(authority)}`; leads `leads:cc:${norm(company)}|${norm(city)}`; events `events:nd:${norm(name)}|${istDate(date)}` (IST calendar date `YYYY-MM-DD`). Omit keys whose inputs are absent.
  - `interface FeedReport { added: number; updated: number; unchanged: number; skippedDeleted: number; invalid: { row: number; reason: string }[] }`
  - `mergeImport(store: Store, batches: { feed: Feed; items: Normalized<any>[] }[], now: Date): { store: Store; report: Record<Feed, FeedReport> }` — pure; does not mutate input.

- [ ] **Step 1: Write failing tests**
  - New tender → added with generated `id`, `source:'import'`, `status:'New'`, `createdAt=updatedAt=now.toISOString()`; if the incoming item carries `id`/`createdAt`/`updatedAt`/`source`, those are kept.
  - Existing tender (status `Bidding`, notes `'call Ravi'`) matched by `referenceNo`; incoming has `status:'New'`, `notes:'x'`, new `estimatedValue` → value updated, status stays `Bidding`, notes stay `'call Ravi'`, counted `updated`, `updatedAt` = now.
  - Existing tender with `notes` absent; incoming `notes:'from script'` → notes taken (user-owned field at default).
  - Matched tender, incoming lacks `primeContractors` → stored `primeContractors` kept.
  - Matched by `title`+`authority` differing only in case/spacing → one record.
  - Incoming identical to stored research fields → `unchanged`, `updatedAt` not bumped.
  - Matched event with stored checklist `[A(done), Custom]`; incoming checklist `[A, B]` → stored checklist unchanged.
  - New event with no checklist → `DEFAULT_CHECKLIST` items, all `done:false`.
  - `store.deleted` contains `tenders:ref:gem/1`; incoming tender with `referenceNo:'GEM/1'` → not added, `skippedDeleted: 1`.
  - Same new lead appears twice in one batch, and again in a second batch → exactly one lead stored; report `added:1`. (Review Focus 2)
  - Invalid items pass through to `invalid` with their row and reason.
- [ ] **Step 2:** `npm test -- merge` → FAIL.
- [ ] **Step 3:** Implement: work on a copy; build a key→index map per feed, updating it as records are added so later duplicates match. Changed = any non-user-owned incoming field differs from stored.
- [ ] **Step 4:** `npm test -- merge` → PASS.
- [ ] **Step 5:** Commit `feat: import merge preserving user-owned fields and honouring deletions`.

---

### Task 6: Store reducer and hook

**Files:**
- Create: `src/state/store.ts`, `src/state/useStore.ts`, `src/state/store.test.ts`

**Interfaces:**
- Consumes: `Store`, `matchKeys`, `emptyStore`, `buildSampleData`, `loadStore`, `saveStore`.
- Produces:
  - `type Action = { type:'add'; feed: Feed; record: Tender|Lead|EventItem } | { type:'update'; feed: Feed; id: string; patch: Partial<...> } | { type:'remove'; feed: Feed; id: string } | { type:'replace'; store: Store }`
  - `storeReducer(state: Store, action: Action, now: Date): Store` — `update` sets `updatedAt`; `remove` appends the record's `matchKeys` to `deleted` (deduped).
  - `useStore(): { store: Store; dispatch: (a: Action) => void; warning?: string; saveError: boolean; resetToSample(): void; clearAll(): void }` — loads once from `window.localStorage`, saves after every change; `saveError` true when the last `saveStore` returned false (Review Focus 4). `resetToSample` → `replace` with `buildSampleData(new Date())`; `clearAll` → `replace` with `emptyStore()` (both reset `deleted`).

- [ ] **Step 1: Write failing tests** for the reducer: add appends; update merges patch and bumps `updatedAt`; remove deletes the record and `deleted` gains its keys (e.g. a tender with `referenceNo:'GEM/1'` yields `tenders:ref:gem/1`); replace swaps the store.
- [ ] **Step 2:** `npm test -- state` → FAIL.
- [ ] **Step 3:** Implement reducer and hook (`useReducer` wrapper passing `new Date()`; `useEffect` on `store` calls `saveStore`).
- [ ] **Step 4:** `npm test -- state` → PASS.
- [ ] **Step 5:** Commit `feat: store reducer with deletion tombstones and persistence hook`.

---

### Task 7: App shell — header, KPI bar, tabs, UI primitives

**Files:**
- Create: `src/components/ui/{Modal,ConfirmDialog,Select,MultiSelect,Badge,Toast}.tsx`, `src/components/{Header,KpiBar,FeedTabs,CountdownBadge}.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/KpiBar.test.tsx`

**Interfaces:**
- Consumes: `useStore`, `computeKpis`, `countdown`.
- Produces:
  - `type TabFilter = { tab: Feed; preset?: 'deadlinesUnder7d' | 'pitches' | 'meetings' | 'active' }`
  - `<KpiBar kpis onSelect={(f: TabFilter) => void} />` — four cards in spec order; Deadlines card amber when > 0.
  - `<FeedTabs active counts onChange search onSearch />`
  - `<CountdownBadge deadline now />` — re-renders every 60 s via a shared `useNow(60_000)` hook in `CountdownBadge.tsx` (exported).
  - `<Header onImport onExport onQuickAdd onReset onClear />` — overflow menu with Reset/Clear, each behind `ConfirmDialog`.
  - `Modal`: focus trap, Esc closes, `aria-modal`, labelled by its title.
  - App shows `warning` and `saveError` in a dismissible `Toast`.
- [ ] **Step 1: Write failing test:** render `KpiBar` with `{activeTenders:14,pitchesSent:5,deadlinesUnder7d:3,scheduledMeetings:2}`; the four labels from spec §6 and values are present; clicking "Upcoming Deadlines" calls `onSelect` with `{ tab:'tenders', preset:'deadlinesUnder7d' }`.
- [ ] **Step 2:** `npm test -- KpiBar` → FAIL.
- [ ] **Step 3:** Implement per spec §6 layout sketch and Global Constraints theme. Lucide icons in KPI cards and header buttons.
- [ ] **Step 4:** `npm test` → PASS; `npm run dev` shows header, KPI values from sample data, three tabs with counts.
- [ ] **Step 5:** Commit `feat: app shell with header, KPI bar and feed tabs`.

---

### Task 8: Tenders tab

**Files:**
- Create: `src/components/tenders/TendersTab.tsx`, `src/components/tenders/TendersTab.test.tsx`

**Interfaces:**
- Consumes: `Tender[]`, `dispatch`, `TabFilter.preset`, search string, `CountdownBadge`, `formatINR`.
- Produces: `<TendersTab tenders search preset onEdit={(t: Tender) => void} dispatch />`; exported pure `filterTenders(tenders, filters, search, now): Tender[]` and `sortTenders(tenders, now): Tender[]`.

- [ ] **Step 1: Write failing tests** for `filterTenders`/`sortTenders`: portal filter; status multi-select; "Prime match only"; "DPIIT only"; preset `deadlinesUnder7d` keeps only active tenders due within 7 d; preset `active` keeps status ≠ Passed and deadline not passed; preset `pitches` keeps status `Subcontracting Outreach`; search matches title or authority case-insensitively; sort by deadline ascending with closed tenders last. One render test: changing a row's status select dispatches `update` with `{ status: 'Bidding' }`.
- [ ] **Step 2:** `npm test -- TendersTab` → FAIL.
- [ ] **Step 3:** Implement table per spec §6 Tenders tab: Title/Authority, Value, Deadline badge, DPIIT Yes (emerald)/No, inline status select, "Prime Contractor Match" tag (shows `primeContractors` on hover if present). Row click → `onEdit`. Empty state with Quick Add / Import buttons.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: tenders feed with filters, countdowns and inline status`.

---

### Task 9: Leads tab

**Files:**
- Create: `src/components/leads/LeadsTab.tsx`, `src/components/leads/LeadsTab.test.tsx`

**Interfaces:**
- Produces: `<LeadsTab leads search preset onEdit dispatch />`; exported `filterLeads(leads, filters, search, now)`, `sortLeads` (priority desc).

- [ ] **Step 1: Write failing tests:** city filter; signal type filter; outreach status filter; preset `meetings` keeps `Meeting Scheduled` with future `meetingAt`; search matches company or contact name; sort by `priorityScore` desc. Render test: choosing "Meeting Scheduled" opens a date-time prompt; confirming dispatches `update` with `outreachStatus` and `meetingAt`; cancelling dispatches nothing.
- [ ] **Step 2:** `npm test -- LeadsTab` → FAIL.
- [ ] **Step 3:** Implement table per spec §6: Company, City, Signal (type + detail), Decision Maker (name, role, contact icons linking `mailto:`/`tel:`/LinkedIn), Priority pill (≥75 cyan, 50–74 neutral, <50 muted), inline Outreach status. Empty state.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: leads feed with filters, priority and meeting scheduling`.

---

### Task 10: Events tab

**Files:**
- Create: `src/components/events/EventsTab.tsx`, `src/components/events/EventCard.tsx`, `src/components/events/EventsTab.test.tsx`

**Interfaces:**
- Produces: `<EventsTab events search onEdit dispatch />`, `<EventCard event onEdit dispatch />`.

- [ ] **Step 1: Write failing tests:** upcoming events in date order, past ones under a collapsed "Past" section; ticking a checklist item dispatches `update` with the new `checklist`; adding an item appends `{ text, done:false }`; removing deletes it; progress shows `2/5`; attending toggle dispatches `{ attending: true }`.
- [ ] **Step 2:** `npm test -- EventsTab` → FAIL.
- [ ] **Step 3:** Implement cards per spec §6 Events tab. Empty state.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: events feed with prep checklists`.

---

### Task 11: Quick Add / Edit form

**Files:**
- Create: `src/components/RecordForm.tsx`, `src/components/RecordForm.test.tsx`
- Modify: `src/App.tsx` (wire Quick Add button and every `onEdit`)

**Interfaces:**
- Consumes: `normalizeRow` (reuse import validation for form input), `dispatch`, `Modal`, `ConfirmDialog`.
- Produces: `<RecordForm open mode={{ kind:'add'; feed?: Feed } | { kind:'edit'; feed: Feed; record }} onClose dispatch />`.

- [ ] **Step 1: Write failing tests:** in add mode the feed selector switches field sets; submitting a tender with empty Authority shows an inline error and dispatches nothing; Value `₹45,00,000` saves `estimatedValue: 4500000` (Review Focus 5); Value `abc` shows an error; edit mode pre-fills fields and dispatches `update`; Delete asks for confirmation then dispatches `remove`. New records get `source:'manual'`, default status/outreach, `DEFAULT_CHECKLIST` for events.
- [ ] **Step 2:** `npm test -- RecordForm` → FAIL.
- [ ] **Step 3:** Implement. Date inputs use `datetime-local` (interpreted as IST via `parseDate`). Labels on every field; errors linked with `aria-describedby`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: quick add and edit form for all feeds`.

---

### Task 12: Import dialog, export, templates

**Files:**
- Create: `src/components/ImportDialog.tsx`, `src/components/ImportDialog.test.tsx`, `src/lib/download.ts`
- Modify: `src/App.tsx` (wire Import/Export)

**Interfaces:**
- Consumes: `parseFile`, `normalizeRow`, `mergeImport`, `TEMPLATES`, `dispatch({type:'replace'})`.
- Produces: `<ImportDialog open onClose store dispatch />`; `downloadText(filename: string, text: string, mime: string): void`; export handler writing `durlin-command-center-YYYY-MM-DD.json` (IST date) with `{ tenders, leads, events }`.

- [ ] **Step 1: Write failing tests:** dropping a CSV with undetectable headers shows a feed picker before preview; a valid file shows per-feed counts "N new · N updated · N unchanged · N skipped" with expandable invalid reasons and deleted-skips; Cancel leaves the store unchanged; Confirm dispatches one `replace` with the merged store. Round-trip test (pure): export JSON text of `buildSampleData(now)` → `parseFile` → `normalizeRow` → `mergeImport(emptyStore(), …)` reproduces every record's fields exactly (ids, timestamps, checklists included). Export text is built by exported `exportJson(store: Store): string` in `src/lib/download.ts`.
- [ ] **Step 2:** `npm test -- ImportDialog` → FAIL.
- [ ] **Step 3:** Implement drop zone + file input (`accept=".json,.csv"`, `multiple`), "Download templates" links (three CSVs + JSON example), preview, confirm.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: import preview/merge dialog, JSON export and templates`.

---

### Task 13: Final verification

- [ ] **Step 1:** `npm test` → all pass; `npm run build` → no type errors.
- [ ] **Step 2:** In the browser (`npm run dev`): KPIs match the visible data; each KPI card jumps to the right filtered tab; quick-add a tender, reload, it persists; delete it, re-import a CSV containing it, preview shows "skipped (deleted earlier)"; import `TEMPLATES.tendersCsv` twice → second run shows unchanged; change a status, re-import, status kept; Reset and Clear work behind confirmations; layout holds at 1280px and 768px; no console errors.
- [ ] **Step 3:** Write `README.md`: what it is, `npm install`, `npm run dev`, `npm test`, import format pointer to spec §8, data lives in this browser only (export to back up).
- [ ] **Step 4:** Commit `docs: README with run and import instructions`.
