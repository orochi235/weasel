# Findings: apps.forge

## The focus-ring check moves the page between its two pictures, so a ringless stop low in a tall story can pass or throw
- where: apps/forge/a11y.ring.ts:85 (unringed)
- scenario: a story taller than the test viewport, with a Tab stop below the fold. Tab scrolls that stop into view and `shotOf` takes the focused picture. Then `start.focus()` scrolls the window back up to `start`, which sits just before the host at the top, so the stop moves down or off screen. The second `shotOf` builds its fixed frame from the stop's new `getBoundingClientRect()`. If the stop is now off screen, the element screenshot of a fixed frame outside the viewport either captures different pixels, which reads as "drawn differently" and so a ringless stop passes, or the screenshot call throws and the story fails with an error that has nothing to do with rings. Both pictures should be taken with the stop in the same place.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: focus() without preventScroll between the paired pictures
- confidence: likely

## The Tab walk stops after 40 stops and says nothing, so the rest of a large story is never judged
- where: apps/forge/a11y.ring.ts:73 (unringed, `max = 40`)
- scenario: a story with more than 40 Tab stops (a Prefs panel, a DataGrid, a full lab chrome). The loop ends at `i === max` without an error, and `unringed` returns only what it found among the first 40. A ringless control at stop 41 or later passes the sweep. Hitting the cap should fail, or at least report, instead of passing quietly.
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: silent iteration cap
- confidence: sure

## Each hot update of the frame config adds another `vite:preloadError` listener
- where: apps/forge/forge.frame.tsx:15 (module top level)
- scenario: in dev, editing `forge.frame.tsx` or anything it imports re-runs the module. The file disposes `applyGlobals` on HMR (line 46), but each run calls `reloadOnStaleChunks()` again, and that function adds a window listener with no way to remove it (`apps/shared/chunkReload.ts:54`). After N edits, N+1 listeners are attached for the rest of the tab's life. `forge.shell.tsx:11` adds one more in the same document. The listeners are harmless only because `reloadOnce` refuses a second reload inside its 30 s window. The listener should be added once per document, or removed on dispose.
- evidence: read
- severity: low
- fix: apps/forge/forge.frame.tsx, apps/shared/chunkReload.ts
- size: function
- cause: listener installed per module evaluation with no teardown
- confidence: likely

## The list of valid densities is written twice, and the copies can drift apart
- where: apps/forge/themes.ts:35 (DENSITIES / trialChoice)
- scenario: `forge.shell.tsx:34` declares the Density global's options (`compact`, `comfortable`, `roomy`), and `themes.ts` keeps its own `DENSITIES` list to validate against. Add an option to the shell, say `dense`, and the toolbar offers it, but `trialChoice` maps it to `comfortable`, so both the trial's `applyTheme` and LabkitTrial's ThemeProvider ignore it without any error. The same goes for the default: `comfortable` is written in both files. One declaration should feed both.
- evidence: read
- severity: low
- fix: apps/forge/themes.ts, apps/forge/forge.shell.tsx
- size: function
- cause: duplicated option table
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

<!-- done: 4 findings, files read: 24 -->
