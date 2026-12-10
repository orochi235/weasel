# Findings: apps.site_2

No defects found that I would defend to a fixer. Checked and cleared:

- WhatsNew's date columns sort by `Date.parse` instants; unparseable or missing dates become NaN/undefined, which `sortedRows` (packages/ui/src/components/DataGrid/rowSort.ts) places last in both directions.
- The `title` column has no accessor and sorts through `getOwn`, which has no prototype-chain lookup.
- `#${d.id}` links match the hash routing in WeaselDemos.tsx, and `isPlainClick` leaves a modified or middle click to the browser.
- `isoDay` and `ageOf` both count in UTC days, so they agree.
- `FRAME` sits symmetrically on `px` centers, and no glyph body reaches past the frame's inner edge.
- In canvas-kit-demo.css, the `.ckd-nav-whatsnew` overrides tie with `.ckd-nav-section` on specificity and come later in the file, so they win.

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

<!-- done: 0 findings, files read: 15 -->
