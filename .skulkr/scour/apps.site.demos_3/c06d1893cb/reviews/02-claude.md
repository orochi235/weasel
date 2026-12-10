## EffectsDemo's blur-radius readout changes width from 9 to 10 and moves the Vignette checkbox beside it
- where: apps/site/demos/EffectsDemo.tsx:94 (EffectsDemo)
- scenario: drag "Blur radius" from 9 to 10 → Field's `<output>` (last in the Field, but the Field is not last in `.ckd-controls`) grows by one digit, so the whole Field widens and the "Vignette" checkbox after it jumps right on every crossing of 9/10. DitherDemo answers the same question by pinning its threshold readout in a `min-width: 3ch` inline-block (`DitherDemo.module.css` `.readout`); this demo passes the bare number.
- evidence: read (Field.tsx renders label, body, output in that order; `.output` has no min-width)
- severity: low
- fix: apps/site/demos/EffectsDemo.tsx, a demo CSS module (pin the readout to 2ch as DitherDemo does)
- size: line
- cause: variable-length readout without a fixed-width cell
- confidence: likely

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
