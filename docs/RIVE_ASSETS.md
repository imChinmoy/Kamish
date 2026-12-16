# KAMISH Rive Asset Specification & Checklist

KAMISH integrates `@rive-app/react-canvas` through `src/components/rive/` (`RiveProvider`, `RiveScene`, `RiveLoader`).

**Runtime Safety Rule:** `src/components/rive/registry.ts` tracks whether each compiled `.riv` binary exists in `public/rive/`. Until the compiled `.riv` binary is placed in `public/rive/` and marked `available: true` (or detected cleanly without 404 console errors), scenes render state-synchronized SVG/CSS fallback scenes driven by the exact same state machine inputs (`progress`, `isCompleted`, `isActive`, `isLoading`, `isCelebrating`, `themeMode`, `difficulty`, `companionMood`), with automatic reduced-motion and off-screen pausing.

## Generated & Required `.riv` Assets

### 0. `public/rive/kamish-logo.riv`
- **Status:** `[x]` Generated binary `.riv` asset active (`scripts/generate-kamish-logo-riv.mjs` -> `public/rive/kamish-logo.riv`)
- **Art Direction:** Rounded claymorphic app tile with crisp geometric `K` mark, radial/linear lime-graphite accent gradient, and animated telemetry corner beacon.
- **Artboard Size:** `128 x 128` (`KamishLogo`)
- **Animation:** `idle` (`60fps`, 2s seamless loop) rendered in `KamishLogoRive` via self-hosted `/rive/rive.wasm`.

### 1. `public/rive/learning-companion.riv`
- **Status:** `[ ]` Manual `.riv` asset needed (synchronized vector fallback active)
- **Art Direction:** Minimal geometric companion mascot (angular visor/visor-orb silhouette matching KAMISH primary accent & surface neutrals; subtle breathing idle and crisp pulse lines, non-childish).
- **Artboard Size:** `320 x 320`
- **State Machine Name:** `CompanionSM`
- **Inputs:**
  - `companionMood` (`Number`: `0` = idle, `1` = focused, `2` = encouraging, `3` = celebrating)
  - `isActive` (`Boolean`)
  - `isCelebrating` (`Trigger`)
  - `themeMode` (`Number`: `0` = light, `1` = dark, `2` = amoled)
- **Transitions & Outputs:** Idle -> Focused on study timer/session start; Focused -> Celebrating trigger on milestone/level-up; returns cleanly to Idle.

### 2. `public/rive/roadmap-progress.riv`
- **Status:** `[ ]` Manual `.riv` asset needed (synchronized vector fallback active)
- **Art Direction:** Precision orbital ring / segmented engineering milestone beacon using current theme foreground & primary tokens.
- **Artboard Size:** `280 x 280`
- **State Machine Name:** `RoadmapProgressSM`
- **Inputs:**
  - `progress` (`Number`, `0..100`)
  - `isCompleted` (`Boolean`)
  - `isLoading` (`Boolean`)
  - `themeMode` (`Number`)
- **Transitions & Outputs:** Smooth blend state scrubbing from `0%` to `100%`; `isCompleted = true` triggers locked beacon glow & checkmark stroke draw.

### 3. `public/rive/achievements.riv`
- **Status:** `[ ]` Manual `.riv` asset needed (synchronized vector fallback active)
- **Art Direction:** Metallic-matte hexagonal badge seal with crisp geometric facets (matches Midnight Indigo / Solar Gold / Obsidian tones).
- **Artboard Size:** `360 x 360`
- **State Machine Name:** `AchievementSM`
- **Inputs:**
  - `isCelebrating` (`Trigger`)
  - `isCompleted` (`Boolean`)
  - `difficulty` (`Number`: `0` = standard, `1` = rare, `2` = epic)
- **Transitions & Outputs:** Locked matte state (`isCompleted = false`) -> Unlock burst (`isCelebrating`) -> resting emblem luster.

### 4. `public/rive/focus-session.riv`
- **Status:** `[ ]` Manual `.riv` asset needed (synchronized vector fallback active)
- **Art Direction:** Calm concentric chronometer / orbital pendulum for distraction-free deep work and break reminders.
- **Artboard Size:** `240 x 240`
- **State Machine Name:** `FocusSM`
- **Inputs:**
  - `isActive` (`Boolean`)
  - `isCelebrating` (`Trigger`)
  - `progress` (`Number`, `0..100`)
- **Transitions & Outputs:** Paused static ring when `isActive = false`; calm rhythmic sweep when `isActive = true`; gentle completion chime wave on `isCelebrating`.

### 5. `public/rive/empty-state.riv`
- **Status:** `[ ]` Manual `.riv` asset needed (synchronized vector fallback active)
- **Art Direction:** Clean blueprint schematic illustration (floating drafting prism, question node, or project bracket depending on scene variant).
- **Artboard Size:** `320 x 220`
- **State Machine Name:** `EmptyStateSM`
- **Inputs:**
  - `variant` (`Number`: `0` = sheets, `1` = questions, `2` = projects, `3` = activity)
  - `themeMode` (`Number`)
- **Transitions & Outputs:** Subtle 3-second floating loop (`y` +/- 4px) paused immediately under `prefers-reduced-motion` or off-screen intersection.
