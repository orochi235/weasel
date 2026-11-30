## DitherDemo's failed export leaves the old export's box on screen as a blank white page
- where: apps/site/demos/DitherDemo.tsx:163 (export effect `.catch`)
- scenario: an export succeeds (sets `--print-w`/`--print-h` to, say, 1250×469 px), then a later export rejects. The catch sets `canvas.width = canvas.height = 0` but leaves both custom properties set, so `.print` keeps its old CSS size with `background: #ffffff`. The pane shows a large empty white "Exported page" with no caption size, where it should collapse or show nothing.
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: line
- cause: catch path clears the bitmap but not the size properties
- confidence: sure

## DitherDemo's threshold readout `min-width: 3ch` never applies
- where: apps/site/demos/DitherDemo.module.css:31 (.readout), used at apps/site/demos/DitherDemo.tsx:214
- scenario: the readout is a plain `<span>` inside Field's `<output>`; `min-width` has no effect on a non-replaced inline box, so dragging the threshold from 99 to 100 (or 9 to 10) still widens the output and reflows the row. The rule was written to pin that width.
- evidence: read (Field.tsx:66 wraps `output` in `<output className={s.output}>`, a flex item; the span inside stays inline)
- severity: low
- fix: apps/site/demos/DitherDemo.module.css
- size: line
- cause: min-width on an inline element
- confidence: sure

## ExportDemo shows the previous file's download link beside a new export's error
- where: apps/site/demos/ExportDemo.tsx:49 (run)
- scenario: export Page as PNG (link "page.png" appears), then switch format/region and export again so `exportRegions` throws. `setError` fires but `file` is never cleared, so the stale "Download page.png" link sits next to the error alert, reading as if the failed export produced it.
- evidence: read
- severity: low
- fix: apps/site/demos/ExportDemo.tsx
- size: line
- cause: file state not reset at the start of a run or on failure
- confidence: sure

## DitherDemo's one-export-pixel-per-device-pixel sizing goes stale when devicePixelRatio changes
- where: apps/site/demos/DitherDemo.tsx:157 (export effect)
- scenario: the `--print-w`/`--print-h` sizes are computed from `dpr()` only when an export runs; nothing re-runs the effect on a dpr change. Dragging the window from a 2× display to a 1× one (or browser zoom) leaves the export drawn at half or double its device-pixel size, dropping or doubling rows, which the comment says must not happen.
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: function
- cause: dpr read once per export, not subscribed
- confidence: likely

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
