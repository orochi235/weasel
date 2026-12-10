## Flick-to-grid lands off the grid at the right edge of the flick panel
- where: apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)
- scenario: the panel is 600 wide, the grid 60 and the block 40. A flick that coasts to x ≥ 570 rounds to 600, and the clamp `Math.min(area.width - FLICK_BLOCK, …)` turns that into 560, which is not a multiple of 60. So the block "snaps" to x = 560, 20 units off the nearest grid line, when it should land on the last cell that fits (540). The y axis only gets away with it because 160 − 40 = 120 happens to be a grid multiple. The clamp should be to the largest grid multiple ≤ `area − FLICK_BLOCK`.
- evidence: read
- severity: medium
- size: line
- cause: clamp bound not rounded to the grid
- confidence: sure

## Closed-loop preset doubles its start anchor, so dragging that point tears the loop open
- where: apps/site/demos/curveLab/presets.ts:52 (CURVE_PRESETS 'closed-loop')
- scenario: the preset's last anchor `{ x: 200, y: 80 }` repeats its first, which is how the curve closes. RepresentationPanel registers one exclusive affordance region per anchor, so two regions sit at the same point. Dragging there moves only one of them (`anchor-0` or `anchor-6`), and the loop opens with no way to drag the two back together exactly. The description is also wrong for this data: "close via a straight return" never happens, because the repeated anchor already closes the curve and the return segment has zero length.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/presets.ts, apps/site/demos/curveLab/RepresentationPanel.tsx
- size: function
- cause: closure encoded as a duplicate anchor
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

<!-- done: 2 findings, files read: 15 -->
