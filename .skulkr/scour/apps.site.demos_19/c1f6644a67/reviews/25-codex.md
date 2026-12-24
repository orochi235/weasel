## Graph sync publishes partially updated poses on the first simulation tick
- where: apps/site/demos/forceGraph/overrides.ts:23 (syncGraphPoses)
- scenario: Subscribe to scene overrides before the first tick of the 24-node graph. Each new entry is published before its coordinates are updated, so a synchronous subscriber can read a node at (0, 0) and see only part of the new frame. The frame should publish once, after all positions are ready.
- evidence: read
- severity: medium
- fix: apps/site/demos/forceGraph/overrides.ts
- size: function
- cause: publishing through the override table before populating entries instead of using a frame hold
- confidence: sure

## Mesh Off leaves turned-over triangle markers on the canvas
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:159 (createMeshLayers)
- scenario: Select Disc, scrub to step 2, then switch Mesh to Off. The triangle fill and wire disappear while the magenta rings and thick outline segments remain. Off should hide the mesh diagnostics while preserving the shape and solver readout.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: the display mode gates only the lower layer
- confidence: sure

## The solver panel can cover the pins on a narrow canvas
- where: apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css:23 (.panel)
- scenario: On a 320px-wide trial canvas the 270px-wide panel covers most of the preset's central area, including its pins. Pointer input in the covered area reaches the panel instead of the canvas, so the user cannot drag those pins while reading the solver.
- evidence: read
- severity: medium
- fix: apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css
- size: design
- cause: fixed-width interactive overlay with no narrow layout
- confidence: sure

## A rotated resize committed at zero width cannot be reopened by dragging
- where: apps/site/demos/rotatedResize/math.ts:105 (runResize)
- scenario: In the green panel, drag a corner exactly across to the fixed edge in local X and release at zero width. The next corner drag computes a nonzero proposed width, but the rect descriptor remaps the zero source width by a scale of 1 and leaves it at zero. The corner correction can still move the pose as though its width had changed. The demo should allow the collapsed axis to reopen or keep a minimum extent when committing.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: applying an affine bounds remap to a collapsed source axis
- confidence: sure

## The median panel's size claim fails after consecutive resizes
- where: apps/site/demos/rotatedResize/panels.tsx:220 (MedianPanel)
- scenario: Drag the bottom-right corner 40 world pixels to the right and commit, then repeat in the green panel. The first drag makes teal shallower in rotation while leaving its width equal to green's. During the second identical drag teal gains more width than green and purple, and orange is wider still. The displayed median is teal's width even though the caption promises recovery of the correct width.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/panels.tsx
- size: line
- cause: a claim about one resize from shared geometry is applied after the input poses diverge
- confidence: sure

## Adjacent semitones merge in the score roll
- where: apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)
- scenario: Set tension high enough for cluster harmony and urgency low enough for a sustained chord. The root and the semitone above it start together with equal gains and durations. At the demo's 230px height they are about 2.45px apart but each bar is 5px tall, so the two notes merge into one solid block. Distinct pitches should have distinct rows.
- evidence: read
- severity: low
- fix: apps/site/demos/score/scoreRoll.ts
- size: function
- cause: fixed bar height exceeds the pitch spacing
- confidence: sure

## The solver labels a fallback result as another untangling round
- where: apps/site/demos/pinWarpSolverLab/SolverPanel.tsx:83 (SolverPanel)
- scenario: Drag a pin far enough that the injective pass exhausts its iterations with a fold. The solver traces the final attempted round and then emits the local/global fallback with the same round number. Scrubbing across those frames shows different geometry under the same Untangling round label and describes the fallback as an energy-lowering step.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/SolverPanel.tsx, apps/site/demos/pinWarpSolverLab/meshModel.ts, apps/site/demos/pinWarpSolverLab/solverTrace.ts, packages/geom/src/warp/arap.ts
- size: design
- cause: fallback frames carry the same stage and round as the final attempt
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

<!-- done: 7 findings, files read: 18 -->
