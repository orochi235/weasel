## DitherDemo's view stays on whole dots only for the dpr it opened at
- where: apps/site/demos/DitherDemo.tsx:93 (DitherDemo, `useState(() => openingView(180, ratio))` / `pickGrid`)
- scenario: open the demo on a 1× screen, then drag the window to a 2× screen (or zoom the browser). `ratio` from `useDeviceProfile` changes and the export pane's `--print-w`/`--print-h` effect follows it, but the canvas view was computed by `wholeDots(outputGrid(grid), STAGE, dpr)` with the old dpr and is never recomputed. The 180/300 dpi canvas now shows a fractional number of device pixels per dot, so the dither grid beats against the device pixels, which the opening view is there to prevent. It should re-open (or re-snap) the view when `ratio` changes and the user hasn't moved it, or at least on the next `pickGrid`. Today only an explicit grid pick fixes it.
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: function
- cause: opening view keyed on grid only, not dpr
- confidence: likely

## Files read
apps/site/demos/DiagramNodesDemo.tsx
apps/site/demos/DiagramOverlaysDemo.tsx
apps/site/demos/DiagramReorderDemo.tsx
apps/site/demos/DitherDemo.module.css
apps/site/demos/DitherDemo.tsx
apps/site/demos/DownloadLink.module.css
apps/site/demos/DownloadLink.tsx
apps/site/demos/DrapeLabDemo.tsx
apps/site/demos/EasingsDemo.module.css
apps/site/demos/EasingsDemo.tsx
apps/site/demos/EditingDemo.module.css
apps/site/demos/EditingDemo.tsx
apps/site/demos/EditingSessionsDemo.module.css
apps/site/demos/EditingSessionsDemo.tsx
apps/site/demos/EffectChartDemo.tsx
apps/site/demos/EffectsDemo.tsx
apps/site/demos/ExportDemo.module.css
apps/site/demos/ExportDemo.tsx
apps/site/demos/FairingLabDemo.module.css
apps/site/demos/FairingLabDemo.tsx
apps/site/demos/FilletLabDemo.module.css
apps/site/demos/FilletLabDemo.tsx
apps/site/demos/FilletPanel.tsx
apps/site/demos/FontFallbackDemo.module.css
apps/site/demos/FontFallbackDemo.tsx
apps/site/demos/ForceGraphDemo.module.css
apps/site/demos/ForceGraphDemo.tsx
apps/site/demos/GeomDemo.module.css

<!-- done: 1 findings, files read: 28 -->
