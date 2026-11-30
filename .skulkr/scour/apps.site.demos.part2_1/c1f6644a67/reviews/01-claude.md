## EasingsDemo's curve plot clamps every easing to 0–1, so the Back and Elastic curves plot with their overshoot cut flat
- where: apps/site/demos/EasingsDemo.tsx:92 (trackLayer draw)
- scenario: `EASINGS` includes `easeInBack`, `easeOutBack`, `easeInOutBack` and the three Elastic curves, which `packages/geom/src/easings.ts:78-89` documents as leaving the 0–1 range. The plot computes `Math.max(0, Math.min(1, fn(t)))`, so `easeOutBack`'s overshoot past 1 and `easeInBack`'s dip below 0 draw as flat runs along the strip's edge. The strip is described as "The curve's shape", but for these six it shows a different curve from the one the marker above it follows. It should map the curve's real range (or a fixed range wide enough for the overshoot, e.g. −0.5…1.5) into the strip.
- evidence: read
- severity: low
- fix: apps/site/demos/EasingsDemo.tsx
- size: line
- cause: clamp in plot mapping
- confidence: sure

## ExportDemo keeps the previous export's download link up beside a new export's error, and a slower earlier export can overwrite a later one
- where: apps/site/demos/ExportDemo.tsx:48 (run)
- scenario: Export PNG succeeds, so `file` holds `page.png`. Then pick another format whose export throws: `setError(msg)` runs, but `file` is never cleared, so the alert and a working "Download page.png" link show together, which reads as if the failed export produced that file. Separately, `run` has no sequencing: click Export on one format, switch format and click again before the first resolves. Whichever `exportRegions` promise settles last wins `setFile`, so the link can name and hold the first format's blob after the second was asked for. The fix is to clear `file` when an export starts or fails, and drop results from a run that has been superseded (a run counter or ref).
- evidence: read
- severity: low
- fix: apps/site/demos/ExportDemo.tsx
- size: function
- cause: no stale-result guard; file not cleared on error
- confidence: sure

## EasingsDemo's Back and Elastic markers overshoot past the track ends, off the canvas and over the lane labels
- where: apps/site/demos/EasingsDemo.tsx:58 (play)
- scenario: the tween runs from `TRACK_LEFT` (110) to `TRACK_RIGHT - MARKER_SIZE` (562) on a 600 px canvas. `easeOutBack` peaks at about 1.1, so the marker reaches about 562 + 0.1·452 ≈ 607 and passes the canvas's right edge (600). `easeInBack` and `easeInElastic` dip below 0, which carries the marker left past x = 110 onto the right-aligned easing names drawn at `TRACK_LEFT - 8`. The lane layout leaves no margin for overshoot that the easing table is documented to produce.
- evidence: read
- severity: low
- fix: apps/site/demos/EasingsDemo.tsx
- size: line
- cause: track margins ignore documented overshoot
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
