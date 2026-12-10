## Dragging a corner past the fixed corner gives a negative width/height that the SVG overlays cannot draw
- where: apps/site/demos/rotatedResize/math.ts:83 (computeProposedBounds / runResize)
- scenario: on any panel, drag a corner handle across the opposite (fixed) corner. `movedEdges` returns `width += dx` unnormalized, so `runResize` returns a pose with negative `width` or `height`. `GhostRect`, `StackedOverlayPanel` and `MedianPanel` (panels.tsx) render it as `<rect width={-n}>`. SVG treats a negative width as an error and draws nothing, so the ghost and overlay rects vanish mid-drag. The rotation center `pose.x + pose.width / 2` is also computed from the unflipped box. The kit's resize either flips the box or clamps it, so the demo stops mirroring it in exactly the case the demo exists to show.
- evidence: read (movedEdges in packages/core/src/interactions/gestures/resizeHandles.ts:185 does not normalize; nothing in math.ts or panels.tsx does)
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: unnormalized proposed bounds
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

<!-- done: 1 findings, files read: 18 -->
