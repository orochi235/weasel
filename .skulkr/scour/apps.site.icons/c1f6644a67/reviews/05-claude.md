## Each re-evaluation of main.tsx adds another `vite:preloadError` listener
- where: apps/site/main.tsx:10 (module top level)
- scenario: the file's own comment says Vite HMR re-evaluates this module and it reuses the stashed root. Each such re-run also calls `reloadOnStaleChunks()` again, which adds one more `window` `vite:preloadError` listener and never removes the earlier ones. After N re-runs, one stale-chunk event runs N handlers. The first claims the reload window, so the stacking stays harmless only because `reloadOnce` makes the rest no-ops. Guard it the same way the root is guarded, so it runs once per window.
- evidence: read
- severity: low
- fix: apps/site/main.tsx, apps/shared/chunkReload.ts
- size: line
- cause: setup not idempotent across HMR re-evaluation
- confidence: likely

## "One badge per published package" is not true: several public packages have no glyph
- where: apps/site/icons/packages.mjs:6 (PACKAGES)
- scenario: published packages `export`, `lottie`, `paint-kinds`, `prefs-editor`, `prefs-schema`, `scale`, `text-tools`, `tiles` and `ui-canvas` (each has a non-private `@weasel-js/*` manifest) have no entry here, and none in `apps/site/releaseIcons.ts` `PACKAGE_ICONS`. So `packageIcon` returns undefined for them, and the Releases filter shows their chips with no badge while every other package has one. `editing` and `measure` borrow other namespaces' glyphs. Either the comment's promise is kept or the comment is wrong.
- evidence: read
- severity: low
- fix: apps/site/icons/packages.mjs, apps/site/releaseIcons.ts, apps/site/icons.gen.ts, apps/site/icons.table.json
- size: design
- cause: package list hand-kept, not derived from packages/*
- confidence: sure

## Stale glyph descriptions left beside their replacements
- where: apps/site/icons/packages.mjs:183, 200, 220, 238 (quantity, simulation, symmetry, theme)
- scenario: each of these glyphs carries two contradicting comments, and the first describes an older drawing: "A ruler" over the vernier calipers, "A body, the orbit it keeps, and the satellite" over the planet, "Two halves mirrored across an axis" over the split square, and "Light and dark halves of one disc" over the painter's palette. A reader editing the glyph is told it draws something it does not.
- evidence: read
- severity: low
- size: line
- cause: comment not removed when the glyph was redrawn
- confidence: sure

## Orphaned comment promises a gradient wordmark that no rule draws
- where: apps/site/canvas-kit-demo.css:48 (.ckd-sidebar-home:hover)
- scenario: the comment describes a green → yellow → red gradient on the "easel" half of the wordmark, but the only rule under it is `.ckd-sidebar-home:hover { text-decoration: none; }`. No gradient rule exists in the file.
- evidence: read
- severity: low
- size: line
- cause: rule removed, comment kept
- confidence: sure

## `ageOf` says "today" for a timestamp on the previous calendar day
- where: apps/site/isoDay.ts:14 (ageOf)
- scenario: a demo modified at 2026-11-28T23:00Z, viewed at 2026-11-29T10:00Z, is 11 hours old. `ageOf` returns "today", but `isoDay` on the same timestamp gives 2026-11-28. The function's doc ties its month to isoDay's day, yet the "today" bucket is "under 24 hours", not "the same UTC day". The two readouts disagree for any change made late the day before.
- evidence: read
- severity: low
- size: line
- cause: elapsed-time bucket labeled as a calendar day
- confidence: sure

## Files read
apps/site/WhatsNew.module.css
apps/site/WhatsNew.tsx
apps/site/canvas-kit-demo.css
apps/site/canvasBackend.ts
apps/site/colorMode.ts
apps/site/icons.gen.ts
apps/site/icons.table.ts
apps/site/icons/frame.mjs
apps/site/icons/index.mjs
apps/site/icons/kinds.mjs
apps/site/icons/packages.mjs
apps/site/icons/planet.mjs
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 5 findings, files read: 14 -->
