# Findings: apps.site.demos.part3_1

No defects found that I would defend to a fixer. Candidates checked and cleared (by reading the code they call):

- LassoDemo's `V`/`L` hint: `presets.pick` includes `selectPreset`, which mounts `SELECT_TOOLS` (select + lasso), so both tools exist.
- LabLoupeDemo `Card`: `translate() scale()` needs `transform-origin: 0 0`, which `.lab-loupe-stage` sets in `apps/site/canvas-kit-demo.css`.
- Lines3dDemo overlay: `.ckd-stage` is `position: relative`, so the absolutely positioned GL canvas stays inside the stage.
- LayoutDemo: `useAnimatedReflow` reads its options through `useLatest`, so the new options object built on each render causes no churn.
- LoupeModelDemo: `clientToCanvas` reads the layout box, so it works on an SVG element; `loupeInnerView`'s origin matches the viewBox the lens uses.
- KneadLabDemo: the knead action takes `radiusPx` and `strength` as (thunked) params, matching `tune`.
- KeymapDemo: `align.*` takes `to: 'union' | 'pointer'` and `flip` takes `pivot: 'union'`, as the bindings pass.
- LevelOfDetailDemo hint: the text ladder (greek bars from 3 to 6 px) and `collapseBelowPx: 60` match the hint's description.
- MenuDemo.module.css: every class MenuDemo.tsx references is defined.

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

<!-- done: 0 findings, files read: 24 -->
