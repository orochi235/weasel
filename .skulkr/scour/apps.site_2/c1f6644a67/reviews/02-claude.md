## Glyph comments in packages.mjs describe drawings that are no longer there
- where: apps/site/icons/packages.mjs:183 (PACKAGES.quantity), :199 (simulation), :207 (symmetry), :226 (theme)
- scenario: each of these entries carries two stacked comments, the first left from an earlier drawing: `quantity` says "A ruler: numbers with units." above the vernier calipers it draws; `simulation` says "A body, the orbit it keeps, and the satellite on it." and then "A planet, lit from its moon's side" though `planet()` draws no lighting (every part is one flat `currentColor` fill); `symmetry` says "Two halves mirrored across an axis." above the fuller description; `theme` says "Light and dark halves of one disc." above the palette it draws. A reader editing a glyph from `docs/icons.md`'s rules is told the wrong subject.
- evidence: read
- severity: low
- size: line
- cause: superseded comment kept when the glyph was redrawn
- confidence: sure

## Orphaned comment in canvas-kit-demo.css names a gradient rule that no longer exists
- where: apps/site/canvas-kit-demo.css:48 (comment above `.ckd-sidebar-home:hover`)
- scenario: the comment "Warm gradient on the "easel" half of the wordmark — green → yellow → red … (see BooleanOpsDemo)" sits above `.ckd-sidebar-home:hover { text-decoration: none; }`; no rule in the file draws a gradient on the wordmark, so the comment describes styling the sheet does not apply.
- evidence: read
- severity: low
- size: line
- cause: rule deleted, its comment kept
- confidence: likely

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

<!-- done: 2 findings, files read: 14 -->
