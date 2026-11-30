# Findings: apps.site_2

## Live slider readouts under demo canvases reflow their row as the value changes
- where: apps/site/canvas-kit-demo.css:347 (`.ckd-control output`), apps/site/canvas-kit-demo.css:844 (`.ckd-paint-rows output`)
- scenario: dragging a range in a `.ckd-control` row (EffectsDemo's blur slider) or a paint row changes the `<output>` text. Proportional digits and a `min-width: 2ch` sized for two characters let it widen and narrow, going from `9` to `10` or `4.5` to `12.5`, so the controls after it shift on every update. The repo's rule is that such text gets `tabular-nums` and a fixed-width cell sized for its widest value.
- evidence: read
- severity: low
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: min-width too small, no tabular-nums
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

<!-- done: 1 findings, files read: 14 -->
