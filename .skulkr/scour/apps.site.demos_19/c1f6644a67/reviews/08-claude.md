## rotatedResize's `computeProposedBounds` re-implements core's `movedEdges`, and its "mirrors" pointer names a file that does not exist
- where: apps/site/demos/rotatedResize/math.ts:62 (computeProposedBounds)
- scenario: The demo says it "mirrors `src/interactions/actions/defaults/resize.ts`" and "matches `computeProposedBounds` in the kit's `resizeAction` invoker". No such file exists. The kit's code is `packages/editing/src/actions/resize/frame.ts:16`, which projects through `worldDeltaToLocal` and then calls `movedEdges` (`packages/core/src/interactions/gestures/resizeHandles.ts:185`, exported through `editingSeams`/`engine`). The demo copies the edge rule line for line. So the question of which edges a drag moves for an anchor gets answered in two places, and nothing ties them together: if the kit's rule changes (for example, flipping past zero width), the green "correct" panel quietly stops showing what the kit does. A reader who follows the pointer finds nothing.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: duplicated kit rule, stale path in doc comment
- confidence: sure

## `makeGraph` never returns when `links` exceeds the number of distinct node pairs
- where: apps/site/demos/forceGraph/graph.ts:53 (makeGraph)
- scenario: `makeGraph({ count: 4, links: 7, ... }, bounds)` has only 6 distinct pairs, so the `while (links.length < size.links)` loop spins forever and the tab hangs. `count: 1` with any `links > 0` hangs too, because every draw has `a === b`. `GRAPH_SIZES` stays inside the limit, but the function is exported and takes any `GraphSize`. It should cap `links` at `count*(count-1)/2`.
- evidence: read
- severity: low
- size: line
- cause: unbounded rejection-sampling loop
- confidence: sure

## A short note's bar in `scoreRoll` gets a negative width at narrow sizes
- where: apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)
- scenario: `width: (note.length ?? 1) * stepWidth - GAP` goes below zero once `stepWidth < 2`, which happens when the roll is narrower than `2 * SCORE_BAR_STEPS` px, or for a fractional `length` under `GAP / stepWidth`. The rect then has a negative width and draws to the left of its step, over the previous note, instead of drawing as a sliver or not at all. It should clamp to `Math.max(0, …)`.
- evidence: read
- severity: low
- size: line
- cause: unclamped width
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
