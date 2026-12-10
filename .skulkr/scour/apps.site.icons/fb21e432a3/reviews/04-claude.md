## "Created" and "Last modified" date columns are left-aligned
- where: apps/site/WhatsNew.tsx:43 (WhatsNew columns)
- scenario: The Demo updates table renders `YYYY-MM-DD` dates in the `created` and `lastModified` columns. Neither column sets `numeric: true`, and that flag is the only thing that gives a DataGrid cell its right-aligned `s.numeric` class (DataGridRow.tsx:108, DataGridHead.tsx:29). So the dates sit left-aligned, against the repo rule that dates right-align. The cells also don't get tabular figures.
- evidence: read
- severity: low
- fix: apps/site/WhatsNew.tsx
- size: line
- cause: missing `numeric` flag on the date columns
- confidence: sure

## ageOf calls a future-dated timestamp "today"
- where: apps/site/isoDay.ts:19 (ageOf)
- scenario: A demo's `lastModified` comes from a git date. If that date is ahead of the reader's clock (a committer's clock skew, or a reader whose clock is behind), `days` comes out negative. `days < 1` then returns 'today' even when the date is days in the future. It should either show the date itself or say it is ahead, rather than claim it is from today.
- evidence: read
- severity: low
- size: line
- cause: negative day difference folded into "today"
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
apps/site/isPlainClick.ts
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 15 -->
