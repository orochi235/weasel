## rotatedResize demo re-implements core's edge-moving resize math instead of calling it
- where: apps/site/demos/rotatedResize/math.ts:66 (computeProposedBounds)
- scenario: the anchor-relative edge moves after the R(-θ) projection copy core's `movedEdges` (packages/core/src/interactions/gestures/resizeHandles.ts:185) line for line. That puts one decision in two places. If core changes how a resize moves edges (clamping, flipping past zero width), the demo's "correct" green panel keeps the old math and stops matching the kit it claims to mirror, and nothing catches it.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: duplicated resize math
- confidence: likely

## math.ts names a kit source file that no longer exists as the resize math it mirrors
- where: apps/site/demos/rotatedResize/math.ts:59 (section comment "mirrors `src/interactions/actions/defaults/resize.ts`")
- scenario: a reader following the pointer to check that the demo still matches the kit finds no such file (no `resize.ts` under packages/core/src). There is no reference left to check the demo against.
- evidence: read (Glob for packages/core/src/**/resize.ts finds nothing)
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: line
- cause: stale path in doc comment
- confidence: sure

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
