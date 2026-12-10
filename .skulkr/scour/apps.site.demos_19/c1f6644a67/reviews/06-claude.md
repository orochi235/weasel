## rotatedResize's resize math claims to mirror kit code that no longer exists, and re-implements `movedEdges`
- where: apps/site/demos/rotatedResize/math.ts:60 (computeProposedBounds, section comment and docstrings of computeProposedBounds/runResize)
- scenario: The section header says the math mirrors `src/interactions/actions/defaults/resize.ts`, and the docstring says it "Matches `computeProposedBounds` in the kit's `resizeAction` invoker". Neither the file nor any `computeProposedBounds` exists in packages/core/src (grep finds none). The kit's resize now projects through the box's frame in `domains/snap/resizeBox.ts` (`movedBox` → `movedEdges` in `interactions/gestures/resizeHandles.ts:185`). The demo's anchor-relative edge math (lines 76-80) is a hand copy of `movedEdges`: the same decision answered in two places. A reader following the pointer finds nothing, and if the kit's edge rule changes (clamping, flipping), the demo that teaches it goes on showing the old rule.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: stale doc pointer, duplicated edge math
- confidence: sure

## The SVG ghost and overlay rects vanish when a resize drags past the fixed corner
- where: apps/site/demos/rotatedResize/panels.tsx:58 (GhostRect), :174 (StackedOverlayPanel), :212 (MedianPanel)
- scenario: Drag a corner handle across the opposite corner. `computeProposedBounds` (math.ts:76-80) does not clamp, and `ROTATED_POSE_DESCRIPTOR.remapBounds` scales by `dst.width / src.width`, so the proposed pose gets a negative `width`/`height`. The ghost, overlay and median panels draw it as an SVG `<rect width={negative}>`. That is an SVG error, so the browser draws nothing and logs one. The overlay and median comparisons go blank for the rest of the drag, while the canvas panels still show the shape.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/panels.tsx (normalize x/width and y/height before drawing, or clamp in math.ts)
- size: function
- cause: unnormalized negative extent in SVG
- confidence: likely

## Files read
apps/site/demos/forceGraph/graph.ts
apps/site/demos/forceGraph/overrides.ts
apps/site/demos/pathEditLabScene.ts
apps/site/demos/pathEffectLab.module.css
apps/site/demos/pathEffectLab.tsx
apps/site/demos/pathLab/pathLab.module.css
apps/site/demos/pathLab/pathLab.tsx
apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css
apps/site/demos/pinWarpSolverLab/SolverPanel.tsx
apps/site/demos/pinWarpSolverLab/meshLayer.ts
apps/site/demos/pinWarpSolverLab/meshModel.ts
apps/site/demos/pinWarpSolverLab/presets.ts
apps/site/demos/pinWarpSolverLab/solverTrace.ts
apps/site/demos/rotatedResize/math.ts
apps/site/demos/rotatedResize/panels.tsx
apps/site/demos/score/scoreRoll.ts
apps/site/demos/shapedVisualOrder.ts
apps/site/demos/warpLab.tsx

<!-- done: 2 findings, files read: 18 -->
