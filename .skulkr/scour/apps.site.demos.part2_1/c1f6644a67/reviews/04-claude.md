## ExportDemo keeps showing the previous export's download link after a failed export
- where: apps/site/demos/ExportDemo.tsx:46 (run)
- scenario: export PNG of the page (link "Download page.png" shows), then pick a format whose export throws (or the selection region fails): `setError(msg)` runs but `file` is never cleared, so the alert sits beside a working link to the earlier, different export, which reads as the result of the failed one. Should clear `file` when a new export starts or fails.
- evidence: read
- severity: medium
- size: line
- cause: `file` not reset on new run / failure
- confidence: sure

## ExportDemo lets an earlier, slower export overwrite a later one
- where: apps/site/demos/ExportDemo.tsx:46 (run)
- scenario: click Export with format SVG on Selection, switch to PNG/Page and click again before the first resolves; whichever `exportRegions` promise settles last wins `setFile`/`setError`, so the link can name and hold the first request's file after the second was asked for. No sequence token or staleness check guards the awaits.
- evidence: read
- severity: low
- size: function
- cause: no latest-request guard on async result
- confidence: likely

## DiagramOverlaysDemo's "+" can duplicate an edge when the data changed since the render
- where: apps/site/demos/DiagramOverlaysDemo.tsx:16 (insertOn), :66 (overlay onClick)
- scenario: the click handler passes `hoveredEdge`, an object from the render-time `data`, into a `setData` updater that receives the latest `d`. `insertOn` drops the old edge by identity (`e !== edge`); if `d` is a newer state (a second click on "+" before React re-renders, which removes the overlay), the identity never matches, so the original edge stays and two more are added: the split edge exists alongside its replacement and a second "step N" node appears. Match by `edgeIdOf` / from+to on `d` instead.
- evidence: read
- severity: low
- size: function
- cause: identity match against stale closure value
- confidence: likely

## DrapeLabDemo writes scrubbed radii off the Radius slider's step
- where: apps/site/demos/DrapeLabDemo.tsx:16 (scrubbedRadius)
- scenario: a wheel scrub reports e.g. 163.4 px; `scrubbedRadius` rounds to 163 and clamps, then `setConfig('radius', 163)` — but the field is `.step(5)`, so the config holds a value the slider can't land on and its readout/thumb disagree with what the slider would produce. The doc comment says it holds the value "to the slider", but only the range is honored, not the step. Round to the nearest 5.
- evidence: read
- severity: low
- size: line
- cause: rounds to 1 instead of the field's step
- confidence: likely

## DitherDemo's export pane keeps its old CSS size after an export fails
- where: apps/site/demos/DitherDemo.tsx:177 (export effect catch)
- scenario: a successful export sets `--print-w/--print-h` on the canvas; a later failure sets `canvas.width = canvas.height = 0` but leaves those properties, so the `.print` element keeps its last size with `background: #ffffff` — a blank white page shown where the export used to be, under a caption with no size. Should remove the two properties (or hide the canvas) on failure.
- evidence: read
- severity: low
- size: line
- cause: style vars not reset on failure path
- confidence: sure

## DitherDemo's export pixel-per-device-pixel sizing goes stale when devicePixelRatio changes
- where: apps/site/demos/DitherDemo.tsx:166 (export effect)
- scenario: the effect sizes the canvas as `image.width / dpr()` only when it reruns on scene/grid/method/threshold/crisp changes; dragging the window from a 2× to a 1× display (or browser zoom) changes `devicePixelRatio` without rerunning it, so the export is shown at half/double scale — exactly the "drops or doubles rows" the comment warns about — until some other control changes.
- evidence: read
- severity: low
- size: function
- cause: dpr not a dependency / not observed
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

<!-- done: 6 findings, files read: 29 -->
