## "Demo updates" date columns are left-aligned: they are not declared `numeric`
- where: apps/site/WhatsNew.tsx:43 (WhatsNew, `created` and `lastModified` columns)
- scenario: open the Demo updates page → the Created and Last modified columns of `YYYY-MM-DD` dates render left-aligned in proportional digits, because DataGrid only right-aligns and applies tabular digits to a column with `numeric: true` (packages/ui/src/components/DataGrid/DataGrid.tsx:31). The repo rule says dates right-align; the grid already has the switch for it.
- evidence: read
- severity: low
- size: line
- cause: `numeric` flag omitted on date columns
- confidence: sure

## Live slider readouts under demo canvases use proportional digits, so they jitter as values change
- where: apps/site/canvas-kit-demo.css:349 (`.ckd-control output`), also :853 (`.ckd-paint-rows output`)
- scenario: drag EffectsDemo's blur slider (or a paint-panel slider) → the `<output>` value updates every input event in proportional digits (no `tabular-nums` anywhere in apps/site CSS), so its glyph widths change and a right-aligned value shifts left/right on each step; `min-width: 2ch` also fails to hold a 3+ digit value, so the row reflows when the count of digits changes. Should set `font-variant-numeric: tabular-nums` and a min-width sized for the widest value.
- evidence: read
- severity: low
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: missing tabular-nums / undersized fixed cell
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
apps/site/isPlainClick.ts
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 15 -->
