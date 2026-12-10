# Design brief: Durlin Command Center (redesign, December 2026)

**Product:** internal BD command center for one user (the founder). Used for a morning triage on a laptop, sometimes on a phone.
**Pattern:** app shell: header toolbar, KPI strip, then tabbed data views (ui-ux-pro-max "Data-Dense Dashboard", density 8, motion 3).
**Direction:** a Kerala evening. The canvas is the deep blue-green of the backwaters after sunset, and the accent is kasavu gold, the thin gold border on a Kerala mundu. This replaces the earlier neutral zinc + cyan, which read as a generic dev-tool theme. The tool suggested a light blue/amber palette; I kept dark because the founder asked for dark mode.

## Colour tokens (src/index.css `@theme`)
Each family keeps Tailwind's 50 to 950 steps, so classes read `bg-ink-900`, `text-gold-300`.

| Family | Role | Key steps |
|---|---|---|
| ink (hue 200, low chroma) | canvas, surfaces, borders, text | canvas 950, surface 900, line 800, body text 300, muted 400, faint 500 (4.5:1 or better on canvas) |
| gold (hue 85) | primary actions, focus ring, active tab, selected filters | buttons 400 with ink-950 text, text 300 |
| sea (hue 170) | positive: DPIIT yes, Won, checklist done | 300 to 400 |
| apricot (hue 55) | due within 7 days | 300 to 400 |
| rose (hue 15) | due within 3 days, destructive actions | 300 to 500 |
| lilac (hue 295) | Prime Contractor Match tag only | 200 to 400 |

Colour never carries meaning alone: deadline badges show the day count, and tags carry text.

## Type
- **Fraunces** (variable, bundled): wordmark and the KPI figures only. These are the one memorable element.
- **IBM Plex Sans** 400/500/600: everything else. Tabular figures everywhere numbers line up.
- Scale: 11 (meta), 12 (secondary), 14 (body and table), 15 (title), 36 (KPI figure).
- Labels are in sentence case, without tracked capitals or monospace.

## Spacing and shape
- 4px grid; card padding 16; table cells 12 by 10; section gap 20.
- Radius: 6 for controls, 8 for inputs and buttons, 12 for cards and modals.
- Signature detail: a kasavu double gold rule (one thick line, one thin) at the top edge of the page.

## Motion
120 to 200 ms, ease-out on enter, instant exit. Only transform and opacity animate. `prefers-reduced-motion` removes movement. Buttons scale to .97 when pressed.
