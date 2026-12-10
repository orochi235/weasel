## DownloadLink labels a 1024-byte unit "kB"
- where: apps/site/demos/DownloadLink.tsx:14 (DownloadLink)
- scenario: a 100 000-byte export → the link reads "97.7 kB", where kB (SI, 1000 bytes) should read "100.0 kB"; dividing by 1024 makes the unit KiB, so the label and the figure disagree by 2.4%
- evidence: read
- severity: low
- fix: apps/site/demos/DownloadLink.tsx
- size: line
- cause: binary divisor under a decimal unit label
- confidence: sure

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
