# Design brief — Durlin Command Center (polish pass)

**Product:** internal BD command center, one user (founder), daily morning triage on a laptop. Scan speed beats decoration.
**Pattern:** app shell → header toolbar · KPI strip · tabbed data views (ui-ux-pro-max "Data-Dense Dashboard", density 8, motion 3).
**Palette:** founder's spec kept over the tool's light/blue suggestion.

## Tokens
| Role | Value |
|---|---|
| Canvas | zinc-950 `#09090b` |
| Surface | zinc-900/60 on canvas, 1px zinc-800 border |
| Raised (modals, menus) | zinc-900 + shadow-black/50 |
| Text strong / body / muted / faint | zinc-50 / zinc-300 / zinc-400 / zinc-500 (≥4.5:1 on zinc-950 for body and muted) |
| Primary accent | cyan-400 (actions, focus ring, active tab) |
| Positive | emerald-400 (DPIIT yes, Won, completed checklist) |
| Urgency | amber-300/400 (≤7 days), red-300/500 (≤3 days, destructive) |
| Partner/subcontract | violet-300 (Prime Contractor Match only) |

## Type
- UI: **IBM Plex Sans** (400/500/600), numbers & codes: **IBM Plex Mono** (KPI values, money, countdowns, reference numbers). Bundled via @fontsource so it works offline.
- Scale: 11 (table header caps, meta) · 12 (secondary) · 14 (body/table) · 15 (title) · 30 (KPI value).
- Tabular numerals everywhere numbers line up.

## Spacing & shape
- 4px grid; card padding 16; table cell 12×10; section gap 20.
- Radius: 6 controls, 8 inputs/buttons, 12 cards/modals.

## Components
Header toolbar · KPI tile (button) · tabs with counts · filter chips/multiselect · data table with sticky header · status select · countdown badge · event card with checklist · modal (form, confirm, import).

## Motion
120–200 ms, ease-out for enter, faster exit; transform/opacity only; `prefers-reduced-motion` disables non-essential motion. Press feedback on buttons (scale .97).
