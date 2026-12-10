## EffectsDemo's blur-radius readout changes width mid-drag and shifts the Vignette checkbox beside it
- where: apps/site/demos/EffectsDemo.tsx:94 (EffectsDemo)
- scenario: drag "Blur radius" from 9 to 10 (or 0 → 10). `output={radius}` renders a bare number in Field's `.output`, which has `tabular-nums` and `margin-inline-start: auto` but no fixed width. The digit count goes from one to two, so the Field gets wider and the `Vignette` checkbox that follows it in `.ckd-controls` jumps sideways on every crossing. DitherDemo answers the same case (a 0–255 threshold readout) by pinning the readout in `s.readout` (`display: inline-block; min-width: 3ch; text-align: end`). Here the same decision gets a different answer.
- evidence: read (packages/ui/src/components/Field/Field.module.css:133 `.output`; DitherDemo.module.css `.readout`)
- severity: low
- fix: apps/site/demos/EffectsDemo.tsx, a module CSS beside it (or a shared readout class)
- size: line
- cause: variable-width readout not pinned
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
