## A flick loses its original snap destination after a temporary resize
- where: apps/site/demos/animation/FlickSnapPanel.tsx:108 (flickToGrid)
- scenario: Start a snap toward a cell near the right edge, narrow the browser enough to exclude the cell, then widen it again while the spring is still running. The first refit replaces the intended cell with the clamped cell, so the second refit cannot restore the original destination even though it fits again.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: refit overwrites the unclamped destination
- confidence: sure

## Dragging an open curve's endpoints together permanently joins them
- where: apps/site/demos/curveLab/curveScene.ts:55 (closesOnSeam)
- scenario: In Smooth S-curve, drag the first anchor exactly onto the last, then drag the visible endpoint away. The last anchor now moves too and its independent handle is gone. This was an open preset and should retain independently movable endpoints when their coordinates coincide.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/curveScene.ts, apps/site/demos/curveLab/RepresentationPanel.tsx, apps/site/demos/curveLab/presets.ts
- size: design
- cause: coordinate equality doubles as closure state
- confidence: sure

## NURBS readout counts control polygon edges as curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)
- scenario: Choose Near-circle. The NURBS panel shows three segments for four anchors, although its clamped cubic has a single nonzero knot span. The readout should count the curve's mathematical pieces.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/nurbs.ts, apps/site/demos/curveLab/ReadoutHud.tsx
- size: function
- cause: shared anchor count used across representations
- confidence: sure

## Ripple shaders raise a negative value to a floating-point power
- where: apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG)
- scenario: Click in the Ripple panel. Once the wave expands, fragments inside its radius have a negative distance-minus-radius. Both this shader and RIPPLE_WGSL at line 97 pass that value to pow, whose result is undefined for negative bases. Backends can lose the inner half of the distortion or sample an invalid coordinate where the Gaussian should be symmetric.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: pow used to square signed ring distance
- confidence: sure

## The flick switches to its spring while animations are paused
- where: apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)
- scenario: Use Pause animations, flick the block, wait more than 180 ms, and resume. The wall-clock timer selects the cell while the physics clock has had no time to coast, so the block heads for a cell picked from the release position. The coast and snap should advance with the animator's clock.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: coast duration measured on wall clock
- confidence: sure

## Changing printer resolution thickens the one-dot rule
- where: apps/site/demos/ditherDemoScene.ts:156 (DOT_RULE.stored)
- scenario: Open Snapped to dots at 180 dpi and select 300 dpi. The 0.25 pt middle rule was stored as 0.4 pt at 180 dpi. Requantizing that stored height at 300 dpi gives two 0.24 pt dots, while snapping the original 0.25 pt height gives one. The printed hairline should be derived from its original dimensions on each grid.
- evidence: read
- severity: low
- fix: apps/site/demos/ditherDemoScene.ts, apps/site/demos/DitherDemo.tsx
- size: design
- cause: regridding already rounded dimensions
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
