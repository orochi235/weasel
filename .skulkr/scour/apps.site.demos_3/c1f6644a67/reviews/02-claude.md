# Findings: apps.site.demos.part2_1

## Every threshold step or edit starts a full page export that is never canceled, so stale exports pile up
- where: apps/site/demos/DitherDemo.tsx:150 (DitherDemo, export effect)
- scenario: at 300 dpi with Floyd–Steinberg, drag the Threshold slider across its range. Each of the up to 255 value changes reruns the effect, and `exportPage` starts a whole raster-plus-CPU-dither of the page. The cleanup only sets `live = false`, so every superseded export still runs to completion and its result is thrown away. The work queues up, and the canvas and export lag far behind the slider. Moving a shape does the same thing, once per `version` bump. Expected: a superseded export is aborted (or debounced) and does not cost the work of a full export.
- evidence: read (`exportPage` in apps/site/demos/ditherDemoExport.ts:72 takes no signal; the effect has no debounce)
- severity: medium
- fix: apps/site/demos/DitherDemo.tsx, apps/site/demos/ditherDemoExport.ts
- size: function
- cause: no cancellation or coalescing of in-flight exports
- confidence: likely

## The exported canvas keeps its CSS size from the devicePixelRatio at export time, so a browser zoom breaks the one-to-one pixel mapping
- where: apps/site/demos/DitherDemo.tsx:160 (DitherDemo, export effect)
- scenario: export at 300 dpi, then zoom the browser with Cmd+plus, which changes `devicePixelRatio`. `--print-w`/`--print-h` were computed from the old `dpr()`, and nothing reruns the effect when the ratio changes. The export is now shown at a non-integer device-pixel scale, which is the "drops or doubles rows" the comment says this sizing exists to prevent. `openingView` likewise uses a stale `dpr()`. Expected: the size is recomputed when the ratio changes, for example through a `matchMedia('(resolution: …dppx)')` listener.
- evidence: read
- severity: low
- size: function
- cause: dpr read once, not subscribed
- confidence: likely

## A failed export leaves a blank white box at the previous export's size
- where: apps/site/demos/DitherDemo.tsx:166 (DitherDemo, export effect `.catch`)
- scenario: one export succeeds, and a later one rejects, for example because the WebGL context is lost. The catch sets `canvas.width = canvas.height = 0`, but it leaves the inline `--print-w`/`--print-h` properties in place. `.print` has `background: #ffffff` and takes its size from those properties, so the figure shows an empty white rectangle at the old export's size instead of collapsing. Expected: remove the two properties as well (`removeProperty`).
- evidence: read (DitherDemo.module.css `.print`)
- severity: low
- size: line
- cause: teardown resets the bitmap size but not the CSS size
- confidence: sure

## ExportDemo shows the previous file's download link next to a new export's error, and an older export can overwrite a newer one
- where: apps/site/demos/ExportDemo.tsx:47 (ExportDemo, run)
- scenario: (a) Export PNG of the page, which succeeds and shows "Download page.png". Then switch to Selection with a selection that makes the exporter throw, and press Export. `setError` shows the message, but `file` is never cleared, so the old `page.png` link sits beside the error as if it were this export's result. (b) Press Export with format A, switch to format B, and press again. Whichever `exportRegions` promise settles last wins `setFile`, so a slow first export can replace the second. Expected: clear `file` when a run starts or fails, and drop a result whose run has been superseded.
- evidence: read
- severity: low
- size: function
- cause: no per-run token; stale result state not cleared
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
