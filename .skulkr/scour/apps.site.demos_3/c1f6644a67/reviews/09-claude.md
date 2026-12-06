## A failed export leaves the previous export's download link showing beside the error
- where: apps/site/demos/ExportDemo.tsx:48 (run)
- scenario: export the page as PNG (link "Download page.png" appears), then pick a format or region whose export rejects (e.g. Selection with something the format throws on). `setError` shows the error but `file` is never cleared, so the old "Download page.png" link stays beside the error, offering a file that is not what the last Export produced. It should clear `file` when a run starts or fails.
- evidence: read
- severity: low
- size: line
- cause: `file` not reset on start/failure
- confidence: sure

## Two exports in flight land in finishing order, so an older one can replace a newer one
- where: apps/site/demos/ExportDemo.tsx:46 (run)
- scenario: click Export with Page/PNG, switch to Selection/SVG and click Export again before the first PNG encode finishes (PNG encoding is async and slower than SVG). The SVG resolves first and shows, then the PNG resolves and `setFile` overwrites it, so the link offers `page.png` although the latest request was the selection. Nothing tags a run as current (no sequence counter or disabled button while running).
- evidence: read
- severity: low
- size: function
- cause: no latest-request guard on async result
- confidence: likely

## The export preview's CSS size reads devicePixelRatio once, so a zoom or display change breaks "one export pixel per device pixel"
- where: apps/site/demos/DitherDemo.tsx:166 (export effect)
- scenario: let the export render at dpr 2, then change browser zoom (Cmd +/−) or drag the window to a 1× display. `devicePixelRatio` changes, but the effect's deps (`scene, version, printGrid, method, threshold, crisp`) do not, so `--print-w/--print-h` keep the old `image.width / dpr` and the export is drawn at a non-integer device scale: exactly the dropped/doubled rows the comment above it says this sizing exists to prevent. Same stale read in `openingView` for the "whole dots" view. Should re-run on a `matchMedia('(resolution: …dppx)')` change.
- evidence: read
- severity: low
- size: function
- cause: dpr not tracked as an input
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
