## Nine published packages have no Releases-filter badge, though packages.mjs promises one per published package
- where: apps/site/icons/packages.mjs:6 (PACKAGES)
- scenario: `@weasel-js/export`, `lottie`, `paint-kinds`, `prefs-editor`, `prefs-schema`, `scale`, `text-tools`, `tiles` and `ui-canvas` are all published (version 2.0.0, `publishConfig`, none private), yet `PACKAGES` draws no glyph for any of them and `releaseIcons.ts`'s `PACKAGE_ICONS` has no entry, so `packageIcon()` returns `undefined` and their changelog entries and filter chips show without a badge. Every other published package has one (`editing` and `measure` borrow a glyph from another namespace). Expected: one badge per published package, as the file header says.
- evidence: read
- severity: low
- fix: apps/site/icons/packages.mjs, apps/site/releaseIcons.ts, apps/site/icons.gen.ts (regenerated), apps/site/icons.table.json (regenerated)
- size: function
- cause: the badge set was not updated when packages were added
- confidence: sure

## `ageOf` says "today" for anything under 24 hours old, including a commit from yesterday's calendar day
- where: apps/site/isoDay.ts:16 (ageOf)
- scenario: a demo last modified at 2026-11-28T23:00Z, read at 2026-11-29T20:00Z, is 21 h old, so it reads "today". `isoDay` gives that same timestamp as 2026-11-28 in the same table/tooltips. Likewise, 47 h reads "1d ago" even when it was two calendar days ago. The label and the `YYYY-MM-DD` day (UTC, per the doc comment) disagree. Expected: "today" only when the UTC day matches today's UTC day, or the doc says the label counts elapsed 24-hour periods.
- evidence: read
- severity: low
- size: function
- cause: elapsed-time buckets labeled as calendar days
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

<!-- done: 2 findings, files read: 14 -->
