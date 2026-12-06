## LoupeDemo drops the lens's own mode and zoom changes, so its toolbar goes stale and "edit through the lens" reverts them
- where: apps/site/demos/LoupeDemo.tsx:131 (Demo, the createLoupe effect)
- scenario: `createLoupe` rings the lens with its own zoom and Vector | Pixel switch by default (`controls` defaults to `true`, `packages/hud/src/loupe/createLoupe.ts:57`). The demo passes no `onModeChange` or `onFactorChange`. A user switches the lens to pixel on its ring, or zooms it to 32× there: the demo's SegmentedBar still says "vector" and its "scale" readout still says 8×. Then the user ticks "edit through the lens", which rebuilds the loupe from `settings.current` (the React state), and the lens jumps back to vector at 8×. The demo's comment says rebuilding "keeps these", and that only holds when the toolbar was the last thing to change them. `useLoupe` (`packages/hud/src/react/useLoupe.ts:97-98`) wires both callbacks back for exactly this reason.
- evidence: read
- severity: medium
- fix: apps/site/demos/LoupeDemo.tsx
- size: line
- cause: lens-side mode/factor changes not written back to state
- confidence: likely

## LoupeModelDemo zooms the lens out on every wheel event with no vertical delta
- where: apps/site/demos/LoupeModelDemo.tsx:91 (LoupeStage, onWheel)
- scenario: a horizontal trackpad swipe, or a Shift+wheel, over the stage sends wheel events with `deltaY === 0`. `e.deltaY < 0 ? 1.25 : 0.8` reads each of those as "zoom out", so a sideways swipe drops the factor to its 2× floor. It should leave the factor alone when `deltaY` is 0. `preventDefault` also swallows the page's horizontal scroll.
- evidence: read
- severity: low
- fix: apps/site/demos/LoupeModelDemo.tsx
- size: line
- cause: zero delta read as negative direction
- confidence: sure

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

<!-- done: 2 findings, files read: 24 -->
