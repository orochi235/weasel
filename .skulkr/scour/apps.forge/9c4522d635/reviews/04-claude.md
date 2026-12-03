## The focus-ring sweep silently stops judging after 40 Tab presses
- where: apps/forge/a11y.ring.ts:66 (unringed)
- scenario: a story with more than 40 Tab stops (a DataGrid, a full Prefs panel, a Lab with chrome), or one whose stops after the host's own run through portals, exhausts `max = 40`; the loop just ends and returns what it found, so every stop past the 40th is never checked for a ring and the sweep passes. Running out of budget should be reported (or the cap raised to cover the host's tabbables), not read as "all ringed".
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: budget exhaustion indistinguishable from the end of the tab order
- confidence: sure

## The ring check compares each stop with styles read before any earlier stop was focused
- where: apps/forge/a11y.ring.ts:63 (unringed)
- scenario: `before` is read once, before tabbing starts. A control whose focus changes state elsewhere (a react-aria tab list that selects on focus, an expanding row) restyles later stops; when Tab reaches one, `was !== lookOf(el)` is true because of that state change, not a focus ring, and the `continue` counts it as ringed without the pixel check. A stop with no ring is missed. Reading the unfocused look just before each Tab (or always falling through to the pixel check when styles differ) would avoid it.
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts
- size: function
- cause: stale baseline snapshot
- confidence: likely

## The frame's density list repeats the shell's Density options
- where: apps/forge/themes.ts:36 (DENSITIES / trialChoice)
- scenario: the Density global's options and default are declared in `forge.shell.tsx:34-42`, and `themes.ts` hard-codes the same three values and the `'comfortable'` fallback. Adding an option to the shell's declaration (or changing its default) leaves the frame mapping the new value to `comfortable`, so the toolbar shows one density and the story renders another. One definition both should read.
- evidence: read
- severity: low
- fix: apps/forge/themes.ts, apps/forge/forge.shell.tsx
- size: function
- cause: one decision answered in two places
- confidence: sure

## Files read
apps/forge/DevtoolsDock.tsx
apps/forge/a11y.files.ts
apps/forge/a11y.known.ts
apps/forge/a11y.ring.ts
apps/forge/a11y.shards.ts
apps/forge/a11y.suite.tsx
apps/forge/devtools.module.css
apps/forge/devtools.tsx
apps/forge/e2e/csf.mjs
apps/forge/e2e/smoke.mjs
apps/forge/e2e/stories.d.mts
apps/forge/e2e/stories.mjs
apps/forge/fonts.ts
apps/forge/forge.frame.tsx
apps/forge/forge.shell.tsx
apps/forge/frame.css
apps/forge/icons.gen.ts
apps/forge/icons/index.mjs
apps/forge/libraries.css
apps/forge/libraries.ts
apps/forge/mode.ts
apps/forge/themes.ts
apps/forge/vite.config.ts
apps/forge/viteShared.ts

<!-- done: 3 findings, files read: 24 -->
