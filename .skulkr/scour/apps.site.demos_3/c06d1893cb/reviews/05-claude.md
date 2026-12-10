## EffectsDemo's blur-radius readout changes width and shifts the Vignette checkbox beside it
- where: apps/site/demos/EffectsDemo.tsx:94 (EffectsDemo)
- scenario: drag the "Blur radius" range from 9 to 10 (or 10 to 9). Field's row layout puts the `<output>` after the control (`packages/ui/src/components/Field/Field.tsx:74`), and its `.output` class (`Field.module.css:133`) gives it no width floor. So going from one digit to two widens the Field and moves the "Vignette" checkbox after it in `.ckd-controls` on every crossing during the drag. DitherDemo handles the same readout with a `min-width: 3ch` span (`DitherDemo.module.css` `.readout`); this demo should pin its width the same way.
- evidence: read
- severity: low
- fix: apps/site/demos/EffectsDemo.tsx, a new EffectsDemo.module.css (or reuse a shared readout class)
- size: line
- cause: variable-width readout with no fixed-width cell
- confidence: likely

## DownloadLink labels a size divided by 1024 as "kB"
- where: apps/site/demos/DownloadLink.tsx:14 (DownloadLink)
- scenario: export a 51,200-byte PNG and the link reads "50.0 kB". In SI units 1 kB is 1000 bytes, so the right label is 51.2 kB, or "50.0 KiB" if the 1024 divisor is kept. The unit and the divisor disagree, so every size shown is about 2.4% low for the unit it names.
- evidence: read
- severity: low
- size: line
- cause: binary divisor with an SI unit label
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

<!-- done: 2 findings, files read: 28 -->
