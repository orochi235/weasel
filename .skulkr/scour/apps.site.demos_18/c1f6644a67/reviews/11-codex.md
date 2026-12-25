## Ending a flick leaves its coast timer queued
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Release a flick and navigate away within 180 ms. The unmount cleanup cancels physics and clears the flight ref, but the pending timeout still retains the drag and scene through its closure until it fires. Ending the flight should also clear its timer.
- evidence: read
- severity: low
- size: function
- cause: unowned timeout
- confidence: sure

## The ripple shader raises negative inputs to a power
- where: apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG), apps/site/demos/customShaderPrograms.ts:97 (RIPPLE_WGSL)
- scenario: Click the image and let the ring expand. Pixels inside the ring have distance minus radius below zero. Both shaders feed that value to pow, whose result is undefined for negative bases even with exponent 2, so the distortion can produce invalid sampling coordinates where it should use a finite squared distance.
- evidence: read
- severity: medium
- size: line
- cause: signed base passed to pow
- confidence: sure

## The NURBS readout counts control-polygon edges as curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)
- scenario: Select Near-circle. Its four controls form one cubic NURBS knot span, but the HUD reports three segments. The segment count should describe the representation's spans.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/ReadoutHud.tsx, packages/geom/src/curves/types.ts, packages/geom/src/curves/nurbs.ts
- size: design
- cause: shared segment count assumes interpolation
- confidence: sure

## The default S-curve preset supplies an arch
- where: apps/site/demos/curveLab/presets.ts:13 (CURVE_PRESETS)
- scenario: Open the default Smooth S-curve preset and inspect the NURBS panel. These three controls produce a single quadratic arch with the same curvature sign throughout, so the preset fails to demonstrate the reversal of bend its label promises.
- evidence: read
- severity: low
- size: line
- cause: preset controls all bend one way
- confidence: sure

## Coinciding endpoints permanently couple an open curve's anchors
- where: apps/site/demos/curveLab/curveScene.ts:56 (closesOnSeam)
- scenario: In Near-circle, drag its first anchor exactly onto its last anchor. Coordinate equality now labels the open preset as having a seam, so the panel removes the last handle and future drags of the first move both endpoints. The open preset's endpoints should remain independently editable.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/curveScene.ts, apps/site/demos/curveLab/RepresentationPanel.tsx, apps/site/demos/curveLab/presets.ts
- size: design
- cause: coordinate coincidence used as topology
- confidence: sure

## Shrinking the flick stage can strand the block off-canvas
- where: apps/site/demos/animation/FlickSnapPanel.tsx:153 (FlickSnapPanel)
- scenario: Let the block snap near the right edge, then shrink the stage from the right until the block is beyond the new width. Landing cleared the flight ref and the resize callback only updates active flights, so the only draggable block disappears. The settled block should stay on a reachable grid cell.
- evidence: read
- severity: medium
- size: function
- cause: resize refits only active flights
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
