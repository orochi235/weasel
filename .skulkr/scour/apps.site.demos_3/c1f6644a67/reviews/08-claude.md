## ExportDemo keeps showing the previous export's download link beside a failed export's error
- where: apps/site/demos/ExportDemo.tsx:46 (run)
- scenario: export the page as PNG (link "Download page.png" appears), then pick a format/region whose export throws. `run` clears `error` but never `file`, so the old "Download page.png" link stays next to the new error alert, offering a file that is not the export just asked for. It should clear `file` when a new export starts (or on failure).
- evidence: read
- severity: low
- size: line
- cause: stale result state not reset on a new run
- confidence: sure

## DitherDemo's export pane keeps the previous export's size after an export fails
- where: apps/site/demos/DitherDemo.tsx:166 (export effect, catch branch)
- scenario: one export succeeds (sets `--print-w`/`--print-h` on the canvas to, say, 1275×450 px), then a later export rejects. The catch sets `canvas.width = canvas.height = 0` but leaves the two custom properties, so `.print` still lays out at the old CSS size with its white background: the pane shows a blank white page of the old size instead of collapsing. The catch should remove both properties too.
- evidence: read
- severity: low
- size: line
- cause: failure path resets bitmap size but not its CSS size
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

<!-- done: 2 findings, files read: 29 -->
