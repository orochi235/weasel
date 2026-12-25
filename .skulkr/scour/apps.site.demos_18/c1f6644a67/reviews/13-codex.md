## Open curve presets can acquire a seam permanently during a drag
- where: apps/site/demos/curveLab/curveScene.ts:55 (closesOnSeam)
- scenario: Drag the last anchor of the default open curve onto the first, then continue dragging. The next move sees coincident endpoints and moves both together, and subsequent drags expose only one endpoint handle. The open preset should keep two independent endpoints even when they coincide.
- evidence: read
- severity: medium
- fix: apps/site/demos/curveLab/RepresentationPanel.tsx, apps/site/demos/curveLab/presets.ts
- size: design
- cause: seam topology inferred from live coordinates
- confidence: sure

## Ripple falloff uses an undefined power inside the expanding ring
- where: apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG and RIPPLE_WGSL)
- scenario: Click the image and look at pixels closer to the click than the expanding radius. Both shaders raise a negative distance difference to a floating-point power, which can produce undefined results instead of the intended squared distance and smooth distortion.
- evidence: read
- severity: medium
- size: line
- cause: negative base passed to pow
- confidence: sure

## Flick coast expires while the animator is paused
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Press Pause animations, flick the block with velocity, wait more than 180 ms, then press Resume. The timeout has already switched the frozen decay to a spring aimed at the release cell. The block should get its coast before choosing a snap cell. Slowing the shared animator also shortens the coast in animation time.
- evidence: read
- severity: medium
- size: function
- cause: coast deadline uses wall time
- confidence: sure

## The NURBS panel counts control polygon edges as curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)
- scenario: Select Near-circle. The NURBS readout says three segments because there are four anchors. Four control points form one cubic knot span, so the curve has one segment before flattening.
- evidence: read
- severity: low
- size: function
- cause: segment count assumes interpolation between consecutive anchors
- confidence: sure

## The viewport hint gives Mac-only zoom shortcuts on every platform
- where: apps/site/demos/ViewportDemo.tsx:92 (ViewportDemo)
- scenario: On Windows or Linux, follow the displayed Command zoom shortcuts. The default bindings use the platform primary modifier, so the working shortcuts there use Ctrl.
- evidence: read
- severity: low
- size: line
- cause: hard-coded modifier label
- confidence: sure

## Screen-grid mask mode uses different protection in preview and export
- where: apps/site/demos/ditherDemoExport.ts:105 (exportPage)
- scenario: Select Screen, Bayer, and By mask. The live demo disables protection because there is no printer grid, while the export uses a mask on its one-point grid and thresholds the protected marks. The two panes should agree on whether By mask protects the marks at this grid setting.
- evidence: read
- severity: medium
- fix: apps/site/demos/DitherDemo.tsx
- size: function
- cause: preview and export use different mask eligibility conditions
- confidence: sure

## Files read

apps/site/demos/ViewportDemo.tsx
apps/site/demos/WhiteboardDemo.tsx
apps/site/demos/animation/AnimatorWatch.tsx
apps/site/demos/animation/FlickSnapPanel.tsx
apps/site/demos/animation/cardEffects.ts
apps/site/demos/curveLab/ReadoutHud.tsx
apps/site/demos/curveLab/RepresentationPanel.tsx
apps/site/demos/curveLab/curveScene.ts
apps/site/demos/curveLab/overlays.ts
apps/site/demos/curveLab/presets.ts
apps/site/demos/customShaderPrograms.ts
apps/site/demos/diagram/shared.ts
apps/site/demos/ditherDemoExport.ts
apps/site/demos/ditherDemoScene.ts
apps/site/demos/effectChartPictures.ts

<!-- done: 6 findings, files read: 15 -->
