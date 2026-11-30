# Findings: apps.site.demos.part3_1

No defect found that I would defend to a fixer. Checked and cleared:

- LassoDemo's `V select` hint: `presets.pick` includes `selectPreset`, which mounts `selectToolsPreset` (select and lasso), so V is bound.
- KeymapDemo's params: `align.*` takes `to: 'union' | 'pointer'` and `flip` takes `pivot: 'union'` (packages/editing/src/actions/{align,flip}).
- LoupeModelDemo's `clientToCanvas` on an `<svg>`: it reads the element's layout box, not `canvas.width`, so it works on SVG.
- LabLoupeDemo and Lines3dDemo frame loops: `useVisibleRaf` cancels on unmount (packages/react/src/useVisibleRaf.ts:195-202), and the GL resources are released in effect cleanup.
- LayoutDemo's `add tile` limit of 4 against the 2×2 `tileGrid` on G (data/layout.scene.json).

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
