## ParallaxDemo pins the ground and anchors zoom to the opening stage height, not the stage's real size
- where: apps/site/demos/ParallaxDemo.tsx:24 (pinGround), apps/site/demos/ParallaxDemo.tsx:154 (zoomTo)
- scenario: the reader drags the DemoStage's bottom handle to make the stage taller (DemoStage supports this: `--demo-stage-dh`, see apps/site/demos/DemoStage.tsx). `pinGround` still sets `y = H - H / scale` with the constant `H = 400`, which keeps screen row 400 on world y = 400. On a 520 px tall stage the ground band (world y 320–400) ends 120 px above the stage's bottom edge, with empty background below it, which breaks the stated "keeps the stage's bottom edge on world y = H". `zoomTo` also zooms about `{ x: W / 2, y: H }`, which is no longer the bottom center. Both should read the canvas's live size (`onResize`), as MinimapDemo does with `mainSize`.
- evidence: read
- severity: low
- fix: apps/site/demos/ParallaxDemo.tsx
- size: function
- cause: constant stage size used for a resizable stage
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
