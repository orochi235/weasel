# Findings: apps.forge

## The focus-ring check's unfocused picture is taken after `start.focus()` has scrolled the stop away, so a stop below the fold is judged on two different pictures
- where: apps/forge/a11y.ring.ts:82 (unringed)
- scenario: a story taller than the test viewport (DataGrid, PropertyPanel, Prefs) has a stop below the fold. Tab scrolls it into view and the focused picture is taken. Then `start.focus()`, called with no `preventScroll`, scrolls back up to the start button, which sits above the host. `shotOf` reads the box again, so the fixed frame now lies partly or wholly outside the viewport. The two pictures then differ in size or content, and a stop with no ring passes as ringed, or the element screenshot of an off-viewport fixed element throws. It should compare the same pixels: `start.focus({ preventScroll: true })`, with `el.focus({ preventScroll: true })` on the way back.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: focus() scrolls between the two pictures
- confidence: likely

## A story with more than 40 Tab stops has its later stops silently left unjudged
- where: apps/forge/a11y.ring.ts:73 (unringed, `max = 40`)
- scenario: a story with more than 40 stops (a DataGrid's cells, a full PropertyPanel or Prefs page) ends the loop at 40 with no error or note. A missing ring on stop 41 or later is never reported, and the sweep reads as clean. It should either run until Tab leaves the host, or fail or report when it reaches the cap with stops still left.
- evidence: read
- severity: low
- size: line
- cause: hard cap with no report when reached
- confidence: likely

## The frame answers "which densities exist" separately from the shell's Density global
- where: apps/forge/themes.ts:34 (DENSITIES / trialChoice)
- scenario: `forge.shell.tsx:35-42` declares the Density options, and `themes.ts` repeats them in its own `DENSITIES` list along with the `'comfortable'` default. Add an option to the shell (for example `spacious`) and the toolbar offers it, but `trialChoice` turns it into `comfortable` without a word, so choosing it does nothing in the trial. Both files should read one shared definition, the way `THEME_GLOBAL` is built from `THEMES`.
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
