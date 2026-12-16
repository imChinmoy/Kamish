# Planly — UI & UX Design Analysis

---

## 1. Visual Language & Observed Design Tokens

From inspecting the rendered screenshots (`1_initial-settle.png`, `3_wait-1.png`, `5_wait-2.png`, `7_wait-3.png`, `9_wait-4.png`, `11_wait-5.png`, `15_wait-7.png`, `dashboard.png`):

### Color System
- **[Observed on TakeUForward Planly]** Dark-first interface:
  - Canvas background: deep obsidian `#0A0B0D` / `#0D0E12`
  - Elevated card surface: `#121418` / `#16181E`
  - Interactive pill / chip surface: `#181A20` with `1px solid rgba(255,255,255,0.08)` hairline borders
  - Selected chip / primary CTA accent: Cobalt / Electric Blue (`#2B7FFF` / `#3B82F6`), subtle blue tint fill (`rgba(59,130,246,0.12)`) and blue border (`#3B82F6`) on selected radio pills
  - Primary text: crisp near-white `#F4F4F5`
  - Secondary / muted text: `#8E95A2` / `#71717A`
  - Semantic status accents (used sparingly):
    - `Completed`: blue or emerald check badge (`#10B981` / `#3B82F6`)
    - `In progress`: muted green/blue pill (`In progress`)
    - `Upcoming` / `Backlog`: neutral slate pill
    - Required asterisk `*`: muted coral/red `#EF4444`
    - Streak / Plus highlight: warm amber `#F59E0B` (only in top bar, never flooding cards)
- **[Reconstruction Direction]** Per our design requirements:
  - Support **both** a crisp, warm-neutral **Light Mode** (default or toggleable: `#FAFAFA` warm off-white canvas, `#FFFFFF` cards, `#111827` deep charcoal typography, `#64748B` muted slate, `#E5E7EB` subtle 1px borders, `#2563EB` single primary cobalt accent) **and** a **Dark Mode** faithful to Planly's obsidian/slate aesthetic (`#0B0D11` canvas, `#13161C` cards, `#3B82F6` cobalt accent).
  - Zero neon glows, zero heavy gradients, zero glassmorphism blur clutter, zero inflated empty spaces.

---

## 2. Layout & Information Hierarchy

### Application Shell
- **[Observed]** Left fixed collapsible sidebar (`240px` expanded, icon rail collapsed) + compact `52px` top utility bar + scrollable main content area.
- **Navigation Structure:**
  - Sidebar grouped cleanly with subtle uppercase section micro-labels (`PREP`, `MY SPACE`, etc.) and 1px horizontal dividers (`<separator>`).
  - Active nav item gets a subtle filled pill (`#1C1F26` in dark / `#F1F5F9` in light) with crisp icon + text.
- **Mobile Adaptation:**
  - Sidebar collapses into a responsive drawer/sheet + compact mobile header, and multi-question forms (like Step 1 `About you`) switch to single-question progressive screens (`PlanlyMobileOnboarding`).

### Component Patterns Observed in Planly
1. **7-Stage Vertical Stepper Timeline (Landing Showcase):**
   - Centered vertical list with dashed/solid blue connector lines and an active node glow dot on the left; framed live product preview card on the right.
2. **Chip / Pill Radio Groups (`Step 1`):**
   - Compact inline rounded-lg buttons (`SDE Intern`, `Software Engineer`, etc.) arranged horizontally wrapping naturally — zero bulky radio circles, instant visual feedback via border + tint.
   - Bottom sticky/anchored footer bar with thin progress bar (`Step 1 of 5`) on left and `Continue ->` button on right.
3. **Sprint Accordion List (`7_wait-3.png`, `9_wait-4.png`):**
   - Clean stacked rows (`Sprint 1 · Arrays, Strings & Hashing`) with status pill (`Completed`, `In progress`, `Upcoming`) and right-aligned `Est. 12h` + chevron.
   - Expanded Sprint reveals Day rows (`Day 1 [Est. 2h 15m] [Today]`, `Day 3 [Day off]` muted), and expanded Day reveals task rows with status circle icon, concise title, and right-aligned duration (`30 min >`).
   - Bottom Sprint Wrap-up banner card with flag icon, concise instruction, and `Complete sprint` button.
4. **Top-Bar Task Chrome & Study Timer (`11_wait-5.png`):**
   - Compact pill cluster (`Task 2 / 4 ▾` + `Day · 4h 20m | 18:00 ⏸`) that opens a clean popover checklist of Today's tasks without leaving the workspace.
5. **Plan Header & Metric Strip (`15_wait-7.png`):**
   - Plan title + inline edit pencil, subtitle `Currently on : Sprint 3`, right-aligned `Adjust plan` + `Take a break` buttons.
   - Clean 3-column or 4-column metric strip separated by subtle vertical hairlines (no heavy nested boxes): `Time spent`, `Sprints completed` (`2 of 6 sprints`), `Est. completion` (`30 Aug 2026`).
6. **Dialogs (`PlanlyDialogs`):**
   - Confirmation dialogs (`Discard this plan?`, `Pause this plan?`, `Delete this plan permanently?`) with clear icon wrap, concise 2-line explanation, and explicit Cancel + Primary/Danger button.
   - Preview diff modal (`Adjust plan` preview) showing old vs new completion date and sprint changes before applying.

---

## 3. Typography & Spacing Discipline
- **Font pairing:** Clean geometric sans-serif (`Inter` / `Geist`) with `tabular-nums` on all timers (`18:00`), hours (`2h 15m`), sprint counts (`2 of 6`), and dates (`30 Aug 2026`).
- **Hierarchy:** `24px–28px` semibold page headings (`tracking-tight`), `16px–18px` section headers, `14px` body/task labels, `12px–13px` metadata & badges.
- **Density:** High signal-to-noise ratio inspired by Linear, Things 3, and Notion — compact row heights (`40px–44px` per task row), `1px` borders instead of drop shadows, and deliberate whitespace.
