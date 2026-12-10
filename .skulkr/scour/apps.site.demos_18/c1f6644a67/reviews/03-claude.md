## Flick snap clamps the right edge to an off-grid x
- where: apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)
- scenario: canvas 600 wide, grid 60, block 40. A flick ending near the right edge (x ≥ 570) rounds to 600, then clamps to `area.width - FLICK_BLOCK` = 560, which is not a grid multiple, so the block "snaps" 20 px off the grid lines drawn under it. The same happens on any axis whose `extent - 40` is not a multiple of 60, e.g. any canvas width from `onResize` other than 100 + 60k. It should clamp to the largest grid multiple ≤ `extent - FLICK_BLOCK` (540 here).
- evidence: read
- severity: medium
- fix: apps/site/demos/animation/FlickSnapPanel.tsx
- size: line
- cause: clamp bound not snapped to grid
- confidence: sure

## Closed-loop preset repeats its first anchor, so two drag handles sit on one point
- where: apps/site/demos/curveLab/presets.ts:52 (CURVE_PRESETS 'closed-loop')
- scenario: the preset ends with `{ x: 200, y: 80 }`, a copy of its first anchor. RepresentationPanel turns each anchor into an exclusive point affordance (`anchor-0`, `anchor-6`) at the same spot. Dragging the top point moves only whichever region wins the hit, so the "closed" loop tears open on the first drag. The description's "close via a straight return" doesn't match either: the closing span is an ordinary curve segment into a coincident anchor (a zero-length segment at the seam), not a straight return. The loop should be closed by the representation, or the seam anchor should move both copies.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/presets.ts, apps/site/demos/curveLab/RepresentationPanel.tsx
- size: function
- cause: closure modeled as a duplicate anchor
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
