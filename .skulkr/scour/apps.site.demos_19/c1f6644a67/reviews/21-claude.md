# Findings: apps.site.demos.part6_3

## rotatedResize's `runResize` lets a drag past the opposite edge produce a negative width/height, which the kit's resize it claims to mirror clamps
- where: apps/site/demos/rotatedResize/math.ts:66 (computeProposedBounds), apps/site/demos/rotatedResize/math.ts:91 (runResize)
- scenario: in RotatedResizeMathDemo, drag a corner handle inward past the opposite corner (dx < -width in the local frame). `movedEdges` returns `width + dx < 0`. `runResize` passes that straight to `remapBounds` and the fixed-corner correction, so every panel's live pose gets a negative width/height. `GhostRect`, `StackedOverlayPanel` and `MedianPanel` then render `<rect width={-n}>`, which SVG rejects as an invalid value (nothing drawn, console error), and the committed scene pose keeps the negative size. The kit's resize (`packages/editing/src/actions/resize/frame.ts`) runs the proposed bounds through `clampToMinSize` before remapping, so the green "correct" panel no longer shows what the kit does, even though the header comment says the code mirrors frame.ts.
- evidence: read (math.ts, panels.tsx, core `movedEdges` in packages/core/src/interactions/gestures/resizeHandles.ts:185, editing frame.ts imports `clampToMinSize`; RotatedResizeMathDemo.tsx:92 calls runResize with raw pointer deltas)
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: min-size clamp omitted from the mirrored resize path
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
