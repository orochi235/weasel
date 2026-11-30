## ExportDemo keeps offering the previous file's download link beside a failed export's error
- where: apps/site/demos/ExportDemo.tsx:46 (run)
- scenario: export Page as PNG (link "Download page.png" appears), then pick a format or region whose export throws → `setError(...)` shows the alert, but `file` is never cleared, so the old "Download page.png" link stays beside the error as if it were this export's result. Overlapping runs have the same gap: a slow first export that resolves after a second one overwrites the newer `file`.
- evidence: read
- severity: low
- fix: apps/site/demos/ExportDemo.tsx
- size: function
- cause: `file` not cleared on start/failure; no stale-run guard
- confidence: sure

## DitherDemo's threshold readout `min-width: 3ch` does nothing, so the readout still changes width
- where: apps/site/demos/DitherDemo.module.css:30 (.readout), used at apps/site/demos/DitherDemo.tsx:216
- scenario: drag Threshold from 128 down past 99 and 9 → the readout's digit count changes and the field narrows each time. The class is on a `<span>` inside Field's `<output>`, and a non-replaced inline box ignores `min-width`, so the pinning the rule was written for never happens.
- evidence: read (Field renders `<output className={s.output}>{output}</output>`, packages/ui/src/components/Field/Field.tsx:66; the span stays `display: inline`)
- severity: low
- fix: apps/site/demos/DitherDemo.module.css
- size: line
- cause: min-width on an inline element
- confidence: sure

## DitherDemo's export pane sizes the image by the devicePixelRatio at export time and never updates when it changes
- where: apps/site/demos/DitherDemo.tsx:149 (export effect)
- scenario: export at 300 dpi on a 2× display, then drag the window to a 1× display (or change browser zoom) → `--print-w/--print-h` still hold `image.width / 2`, so each export pixel is shown at half a device pixel, dropping rows — the exact case the comment "any other size drops or doubles rows" guards against. The effect reruns only on scene/grid/method/threshold/crisp changes, not on DPR.
- evidence: read
- severity: low
- fix: apps/site/demos/DitherDemo.tsx
- size: function
- cause: dpr read once, no DPR-change subscription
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

<!-- done: 3 findings, files read: 29 -->
