## Rotated-resize demo lets a drag past the fixed corner produce negative width/height, and the ghost and panels stop drawing
- where: apps/site/demos/rotatedResize/math.ts:72 (computeProposedBounds)
- scenario: grab a corner handle and drag it past the opposite (fixed) corner. `nw = ob.width + dx` (or `- dx`) goes negative, and so does `nh`. `runResize` hands that to `remapBounds`, which makes the pose's `width`/`height` negative. `GhostRect`, `StackedOverlayPanel` and `MedianPanel` in panels.tsx then render `<rect width={negative}>`, which SVG treats as an error and doesn't draw, so every ghost disappears mid-drag. The scene's rect pose is negative too. It should either flip the anchor (normalize the box) or clamp to a minimum size.
- evidence: read
- severity: medium
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: no flip normalization or clamp on proposed bounds
- confidence: likely

## Rotated-resize math reimplements core's `movedEdges` and claims to mirror a kit invoker that no longer exists
- where: apps/site/demos/rotatedResize/math.ts:64 (computeProposedBounds, runResize)
- scenario: the anchor-relative edge math in `computeProposedBounds` (lines 81-86) is a copy of `movedEdges` in packages/core/src/interactions/gestures/resizeHandles.ts:185, so the same decision has two definitions. The header and docstrings say it "mirrors `src/interactions/actions/defaults/resize.ts`" and "Matches `computeProposedBounds` in the kit's `resizeAction` invoker". Neither that file nor that function is in core (I grepped `packages/core/src/interactions` for `remapBounds`, `fixedCornerOf` and `getRotation?.(` and found no resize invoker that does the project-then-correct path). So the demo teaches a resize pipeline the kit no longer runs, and when the kit's math changes nothing here follows it.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: duplicated edge math, stale mirror claim
- confidence: likely

## `bakeGraphPoses` clears every override on the scene, not only the simulation's own
- where: apps/site/demos/forceGraph/overrides.ts:44 (bakeGraphPoses)
- scenario: `syncGraphPoses` tracks the simulation's own override entries in `entriesOf`. The bake then calls `scene.overrides.clearAll()`, which also drops overrides that any other writer has on the scene (a drag preview or an animator running at the same moment). The bake should clear only the simulation's entries, through the same per-entry identity that `scene.overrides.has(id, entry)` already checks, and drop them from `entriesOf`.
- evidence: read
- severity: low
- size: function
- cause: clearAll instead of clearing own entries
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

<!-- done: 3 findings, files read: 18 -->
