# Findings: apps.site.demos.part6_3

## visualOrder reverses European digits inside a right-to-left piece
- where: apps/site/demos/shapedVisualOrder.ts:15 (reverseClusters), :44 (visualOrder)
- scenario: `scriptPieces` puts leading digits into the RTL piece (`packages/text-shaping/src/scripts.test.ts:43`: `'12 بَ'` → one `rtl` piece), and the shaper returns clusters in logical order with `rtl: true` for each of them. `visualOrder` then reverses every cluster of that run, so `12` is drawn as `21`. Per UBA rule W/L, European numbers inside RTL text keep left-to-right order.
- evidence: read (shaper.pbt.test.ts says clusters come back in logical order, and each glyph's `rtl` is its piece's). Not run.
- severity: low (the demo's fixed samples have no digits; any Arabic/Hebrew text with a number hits it)
- fix: apps/site/demos/shapedVisualOrder.ts
- size: function
- cause: direction taken per piece, not per bidi level; digits never get an LTR sub-run
- confidence: likely

## rotatedResize duplicates the kit's resize edge math, and its comments point at code that no longer exists
- where: apps/site/demos/rotatedResize/math.ts:62 (computeProposedBounds)
- scenario: the anchor-relative bounds step (lines 77–81) is a copy of core's `movedEdges` (`packages/core/src/interactions/gestures/resizeHandles.ts:185`). This answers one decision in two places, so if the kit changes the rule the "green = correct" panel no longer matches what the kit does. The section header names `src/interactions/actions/defaults/resize.ts` and the docstring names `computeProposedBounds` in the kit. Neither exists in `packages/core/src` (searched for both).
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts (call `movedEdges` if it is public; otherwise fix the references)
- size: function
- cause: hand-copied kit math, left behind when the kit's code moved
- confidence: sure

## Score roll draws the lowest and highest pitches half off the canvas
- where: apps/site/demos/score/scoreRoll.ts:44 (scoreRoll)
- scenario: a note at `ROLL_PITCHES.high` (112) gets `y = -ROW/2` and one at `ROLL_PITCHES.low` (20) gets `y = height - ROW/2`. Half of each bar is clipped, even though the doc says the roll's height spans every note `scoreBar` can write.
- evidence: read
- severity: low
- fix: inset the mapped range by ROW/2
- size: line
- cause: center-mapped rows with no inset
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

<!-- done: 3 findings, files read: 18 -->
