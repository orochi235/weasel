## LoupeDemo's mode and scale controls drift from the lens, and toggling "edit through the lens" undoes the lens's own zoom/mode
- where: apps/site/demos/LoupeDemo.tsx:132 (Demo, createLoupe effect)
- scenario: `createLoupe` defaults `controls: true`, so the round lens carries its own zoom ring (stops 1×–64×) and a Vector | Pixel switch (packages/hud/src/loupe/createLoupe.ts:57-72). The demo passes neither `onFactorChange` nor `onModeChange`. The user zooms the lens to 32× from its ring: the "scale" readout still says 8× and the slider sits at 8, and the ring's 32× is outside the slider's 2–16 range. The user then ticks "edit through the lens": the effect rebuilds the loupe from `settings.current` (mode/factor from React state), so the lens jumps back to 8× / the old mode, even though the comment says the rebuild "keeps these". It should report the lens's own changes back to the demo's state with `onFactorChange: setFactor` and `onModeChange: setMode`, or turn the ring off with `controls: false`.
- evidence: read
- severity: medium
- fix: apps/site/demos/LoupeDemo.tsx
- size: line
- cause: lens-side changes never reported back to demo state
- confidence: likely

## Files read
apps/site/demos/KeymapDemo.module.css
apps/site/demos/KeymapDemo.tsx
apps/site/demos/KitSettingsDemo.module.css
apps/site/demos/KitSettingsDemo.tsx
apps/site/demos/KneadLabDemo.tsx
apps/site/demos/LabLoupeDemo.tsx
apps/site/demos/LassoDemo.module.css
apps/site/demos/LassoDemo.tsx
apps/site/demos/LayerListDemo.module.css
apps/site/demos/LayerListDemo.tsx
apps/site/demos/LayeredCurveDemo.module.css
apps/site/demos/LayeredCurveDemo.tsx
apps/site/demos/LayoutDemo.module.css
apps/site/demos/LayoutDemo.tsx
apps/site/demos/LevelOfDetailDemo.tsx
apps/site/demos/Lines3dDemo.module.css
apps/site/demos/Lines3dDemo.tsx
apps/site/demos/LoupeDemo.module.css
apps/site/demos/LoupeDemo.tsx
apps/site/demos/LoupeModelDemo.module.css
apps/site/demos/LoupeModelDemo.tsx
apps/site/demos/MeasureLabDemo.module.css
apps/site/demos/MeasureLabDemo.tsx
apps/site/demos/MenuDemo.module.css

<!-- done: 1 findings, files read: 24 -->
