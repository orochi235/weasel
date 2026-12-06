## Curve lab's grid columns are sized 2px narrower than the stages they hold, so each canvas overruns its panel's right border
- where: apps/site/canvas-kit-demo.css:673 (.curve-lab-grid)
- scenario: CurveLabDemo renders each `RepresentationPanel` as a `.curve-lab-panel` (1px border, `box-sizing: border-box` from the global `*` rule) holding a `DemoStage` of `PANEL_W` = 360 (apps/site/demos/CurveLabDemo.tsx:17). The grid track is `calc(360px + dw)`, so the panel's border box is 360 and its content box 358, while `.ckd-stage` (`flex: none`) is `360 + dw` wide. Every panel's stage pokes 2px past its content box at every drag size: the canvas covers the panel's right border and runs 1px into the gap. The track should be the stage width plus the panel's borders (and read the width from one definition rather than repeating `PANEL_W` as a literal 360 in CSS).
- evidence: read (CurveLabDemo.tsx, curveLab/RepresentationPanel.tsx:140-150, DemoFrame.tsx)
- severity: low
- fix: apps/site/canvas-kit-demo.css, apps/site/demos/CurveLabDemo.tsx
- size: line
- cause: track width omits panel border; width duplicated between TS constant and CSS literal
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
