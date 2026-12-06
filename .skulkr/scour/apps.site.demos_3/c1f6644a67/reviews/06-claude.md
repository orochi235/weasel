## A failed export leaves the export pane drawn at the last export's size, as a blank white box
- where: apps/site/demos/DitherDemo.tsx:173 (DitherDemo, export effect `.catch`)
- scenario: an export succeeds at 300 dpi (sets `--print-w`/`--print-h` to its size), then a later export rejects (a grid or threshold change whose `exportPage` throws). The catch sets `canvas.width = canvas.height = 0` and clears the caption's size, but leaves both custom properties set, so `.print` still lays out at the old export's CSS size with its `#ffffff` background: a large empty white rectangle stands in for "no export". The catch should also remove `--print-w`/`--print-h` (or the pane should hide).
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: line
- cause: teardown of the failed state misses the CSS size vars
- confidence: sure

## The export pane's one-pixel-per-device-pixel sizing goes stale when devicePixelRatio changes
- where: apps/site/demos/DitherDemo.tsx:162 (DitherDemo, export effect)
- scenario: the export is drawn and sized as `image.width / dpr()` once, inside the effect, whose deps don't include the ratio. Dragging the window from a 2× display to a 1× one (or browser zoom) changes `devicePixelRatio` with no other dep change, so the canvas keeps half-size CSS dimensions and the export is shown at a ratio other than one export pixel per device pixel, which the code's own comment says "drops or doubles rows". It stays wrong until some other control triggers a re-export.
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: function
- cause: dpr read once, not subscribed
- confidence: likely

## A failed export keeps the previous export's download link beside the error
- where: apps/site/demos/ExportDemo.tsx:52 (ExportDemo, run)
- scenario: export the page as PNG (link "Download page.png" appears), then export something that throws (e.g. a format whose encoder rejects). The `catch` sets `error` but leaves `file`, so the alert and the old "Download page.png" link show together, reading as though the failing export produced that file. The catch (or the start of `run`) should clear `file`.
- evidence: read
- severity: low
- fix: apps/site/demos/ExportDemo.tsx
- size: line
- cause: error path doesn't reset `file`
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

<!-- done: 3 findings, files read: 29 -->
