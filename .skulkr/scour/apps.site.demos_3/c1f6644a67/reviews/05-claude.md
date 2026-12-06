# Findings: apps.site.demos.part2_1

## Visiting the Screen grid permanently fattens the snapped marks in DitherDemo
- where: apps/site/demos/DitherDemo.tsx:105 (pickGrid), with SCREEN_GRID at :68
- scenario: With "Marks: Snapped to dots" (the default), pick Grid → Screen, then 180 dpi. `pickGrid` writes `SCREEN_GRID` (pitch 1 pt) into `onDots.doc`. Setting `OUTPUT_GRID_KEY` re-snaps every node's stored pose (`packages/core/src/core/scene/outputGrid.ts:69`), and `DOT_RULE.stored` snaps from the already-snapped values. `snapToPitch` is `max(1, round(v/pitch))*pitch` (`packages/geom/src/outputGrid.ts:17`), so the barcode module goes 0.4 pt (180 dpi) → 1 pt (screen) → round(2.5)=3 dots = 1.2 pt back at 180 dpi. The barcode ends up three times as wide as it started (the "Barcode: … pt wide" note shows it), and the 0.25/0.35/0.5 pt rules end up 1.2 pt thick. The 180↔300 round trip happens to come back to the same values; any trip through Screen does not. The marks should return to their 180 dpi sizes, either by re-snapping from the as-drawn sizes or by not storing a 1 pt grid for the screen choice.
- evidence: read (worked through snapToPitch with MODULE = 0.55 and pitch 72/180 = 0.4)
- severity: medium
- fix: apps/site/demos/DitherDemo.tsx, apps/site/demos/ditherDemoScene.ts
- size: function
- cause: lossy re-snap compounds across grid changes
- confidence: sure

## ExportDemo still shows the previous file's download link after a failed export
- where: apps/site/demos/ExportDemo.tsx:51 (run)
- scenario: Export the page as PNG (link "Download page.png" appears). Then pick a format whose export throws, or a target that fails, and press Export. `run` calls `setError(null)` and then `setError(msg)` but never `setFile(null)`, so the alert shows right next to a live link for the earlier file. That link reads as the result of the export that just failed. The file should be cleared at the start of a run, or when it fails.
- evidence: read
- severity: low
- size: line
- cause: stale result state not cleared on failure
- confidence: sure

## DitherDemo's failed export leaves an empty white box the size of the last export
- where: apps/site/demos/DitherDemo.tsx:174 (export effect `.catch`)
- scenario: An export succeeds, so `--print-w`/`--print-h` hold its size. A later export rejects: the catch sets `canvas.width = canvas.height = 0` but leaves both custom properties set. `.print` sizes the element from them with `background: #ffffff`, so a blank white page of the old size stays in the pane with no caption size, which looks like a blank export. The catch should also remove the two properties.
- evidence: read
- severity: low
- size: line
- cause: inline size vars not reset on failure
- confidence: sure

## EditingDemo's description of `arrange` leaves out swap
- where: apps/site/demos/EditingDemo.tsx:27 (PARTS.arrange)
- scenario: The demo prints one line per preset under `presets.draw`. `arrangePreset` includes `swapPreset` (`packages/editing/src/presets/arrange.ts:37`), but the line says only "align, distribute, flip, and reorder the selection", so the page's account of what `draw` adds is incomplete. The fix is to add "swap" to that line.
- evidence: read
- severity: low
- size: line
- cause: doc text out of step with preset
- confidence: sure

## Files read
apps/site/demos/DiagramLiveDemo.tsx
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

<!-- done: 4 findings, files read: 29 -->
