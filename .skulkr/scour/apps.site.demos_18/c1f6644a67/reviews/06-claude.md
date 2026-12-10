## A hard flick to the right edge snaps the block 20 px off the grid
- where: apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)
- scenario: canvas is 600 wide, block 40, grid 60. The decay has no bounds, so a fast flick right coasts past x = 570. Then `round(x / 60) * 60` gives 600 or more, which is clamped to `area.width - FLICK_BLOCK` = 560. The block comes to rest at x = 560, which is not a grid line; the last column that fits is 540. The same happens on any axis whose span minus the block isn't a multiple of 60, which includes every width after `onResize`. The clamp should go to the largest grid multiple ≤ `area - FLICK_BLOCK`, i.e. `Math.floor((area - FLICK_BLOCK) / FLICK_GRID) * FLICK_GRID`.
- evidence: read
- severity: medium
- fix: apps/site/demos/animation/FlickSnapPanel.tsx
- size: line
- cause: clamp bound not snapped to the grid
- confidence: sure

## The "closed loop" preset's description promises a straight closing return that no representation draws, and its doubled seam anchor tears apart when dragged
- where: apps/site/demos/curveLab/presets.ts:47 (CURVE_PRESETS 'closed-loop')
- scenario: the description reads "Open-curve representations close via a straight return". None of the curve representations closes a path: there is no `closed` handling or `Z` anywhere in `packages/geom/src/curves`, and spiro passes `closed: false`. The loop only looks closed because the last anchor repeats the first, so what the panels show is a cusp at the seam, not a straight return. The two anchors are also separate exclusive affordance regions at one point (RepresentationPanel.tsx anchorHandles). Dragging the seam moves only one of them and pulls the loop open.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/presets.ts, apps/site/demos/curveLab/RepresentationPanel.tsx
- size: function
- cause: description doesn't match the curve code; the closing point is two anchors, not one
- confidence: likely

## The "segments" readout counts NURBS flattening segments, not curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:39 (computeStats)
- scenario: `segmentCount` counts every non-M/Z command of `rep.toPath(anchors)`. NURBS is flattened to line segments when it becomes a path (nurbs.ts docstring), so its panel shows the polyline's sample count, while the Bezier and spiro panels show about `anchors − 1`. The panels exist to be compared, so the NURBS figure reads as a much more complex curve when it is only the sampling density.
- evidence: read
- severity: low
- size: function
- cause: path command count used as a stand-in for segment count
- confidence: likely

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

<!-- done: 3 findings, files read: 15 -->
