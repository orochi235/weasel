## Live numeric readouts under demo controls change width as their value changes, shifting the controls beside them
- where: apps/site/canvas-kit-demo.css:331 (`.ckd-control output`; same shape at `.ckd-paint-rows output`, line ~836)
- scenario: dragging a slider whose `<output>` goes from `9` to `10` or `0.5` to `12.5` (EffectsDemo's blur slider, the stroke-and-fill panel's rows). The output has only `min-width: 2ch` and proportional digits, with no `tabular-nums` and no width sized for its widest value. Each change of digit count, and each digit-width change in a proportional face, resizes the cell, and the flex row reflows the slider and its neighbors while the slider is being dragged. The cell should hold a fixed width sized for the widest value and use `font-variant-numeric: tabular-nums`.
- evidence: read
- severity: low
- fix: apps/site/canvas-kit-demo.css
- size: line
- cause: readout width not pinned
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

<!-- done: 1 findings, files read: 15 -->
