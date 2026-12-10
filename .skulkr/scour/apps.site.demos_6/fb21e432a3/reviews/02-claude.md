## PageGridDemo's paper layer paints over the scene whenever the grid is hidden
- where: apps/site/demos/PageGridDemo.tsx:40 (PageGridDemo)
- scenario: turn the grid's "visible" pref off in the form → `usePageGrid` returns `layer: undefined` (packages/editor/src/usePageGrid.ts:54), so `layers` holds only `paper: { before: 'grid' }`. `composeOrderedLayers` finds no `grid` key, warns "dangling reference \"grid\"" and places paper at the tail (packages/core/src/canvas/layerOrder.ts:103-147), after the scene. The opaque white page then covers both rects. It should stay under the scene whether or not the grid shows.
- evidence: read
- severity: medium
- fix: apps/site/demos/PageGridDemo.tsx
- size: line
- cause: anchor names an optional layer
- confidence: sure

## Files read
apps/site/demos/MenuDemo.tsx
apps/site/demos/MermaidKindsDemo.tsx
apps/site/demos/MinimapDemo.module.css
apps/site/demos/MinimapDemo.tsx
apps/site/demos/ModesDemo.module.css
apps/site/demos/ModesDemo.tsx
apps/site/demos/MoveSnapDemo.tsx
apps/site/demos/MultiSelectDemo.tsx
apps/site/demos/PTouchLabelDemo.module.css
apps/site/demos/PTouchLabelDemo.tsx
apps/site/demos/PageGridDemo.module.css
apps/site/demos/PageGridDemo.tsx
apps/site/demos/PaintDemo.module.css
apps/site/demos/PaintDemo.tsx
apps/site/demos/PaintKindsDemo.module.css
apps/site/demos/PaintKindsDemo.tsx
apps/site/demos/PanZoomDemo.tsx
apps/site/demos/ParallaxDemo.tsx
apps/site/demos/PathAnchorEditDemo.tsx
apps/site/demos/PathConstraintsLabDemo.module.css
apps/site/demos/PathConstraintsLabDemo.tsx
apps/site/demos/PathDirectionLabDemo.tsx
apps/site/demos/PathMotionDemo.tsx
apps/site/demos/PathPoseDemo.tsx
apps/site/demos/PathSnapLabDemo.tsx
apps/site/demos/PdfDemo.module.css

<!-- done: 1 findings, files read: 26 -->
