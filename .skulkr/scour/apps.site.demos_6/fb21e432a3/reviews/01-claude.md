## Hill polygons carry duplicate anchors at both bottom corners, visible and separately draggable in path edit
- where: apps/site/demos/ParallaxDemo.tsx:96 (hill)
- scenario: `top` runs i = 0..N, so it already starts at (0, h) and ends at (w, h·(1 − sin π)) ≈ (w, h); the code then appends `{ x: w, y: h }` and `{ x: 0, y: h }`, and `polygonFromPoints` closes back to top[0] = (0, h). Each hill therefore has a doubled anchor at the bottom-right and a doubled one at the bottom-left (plus a zero-length closing edge). The demo mounts `pathTools.paths`, so double-clicking a hill shows two stacked anchors at each bottom corner; dragging one leaves its twin behind and tears a sliver into the hill. Expected: one anchor per corner (append nothing, or build `top` from i = 1..N−1).
- evidence: read
- severity: low
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: endpoints of the sine sweep repeated by the appended base points
- confidence: likely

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
