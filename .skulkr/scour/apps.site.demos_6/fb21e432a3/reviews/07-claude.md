## ParallaxDemo pins the ground and anchors zoom to the stage's opening size, so a resized stage loses the ground pin
- where: apps/site/demos/ParallaxDemo.tsx:23 (pinGround), apps/site/demos/ParallaxDemo.tsx:146 (zoomTo)
- scenario: `DemoStage` is reader-resizable (its handles add `--demo-stage-dh`/`-dw`, DemoStage.tsx:7-12), and the canvas fills it. Drag the stage 150px taller, then pan, wheel-zoom or use the ZoomControl: `pinGround` sets `view.y = H - H / scale` with the constant `H = 400`, so the world point at the stage's bottom edge is `400 + 150/scale` rather than 400. Below the ground rect (world y 320–400) an empty band shows, which the comment ("no zoom or pan can sink the ground off the stage") says can't happen. Shrink the stage and the ground and trees are cut off the bottom. `zoomTo` likewise anchors at `{ x: W / 2, y: H }`, which is no longer the stage's bottom-center. The view should be pinned against the canvas's measured size (`onResize`, as MinimapDemo does).
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: function
- cause: fixed stage dimensions on a resizable stage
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
