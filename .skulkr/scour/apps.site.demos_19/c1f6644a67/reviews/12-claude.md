# Findings: apps.site.demos.part6_3

## scoreRoll draws a note bar with negative width when a step is narrower than the gap
- where: apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)
- scenario: a roll sized under `2 * SCORE_BAR_STEPS` px wide (stepWidth < GAP = 2), or a note of fractional `length` short enough that `length * stepWidth < 2` → `width` is 0 or negative, so the rect is drawn mirrored to the left of its step (or vanishes) instead of as a thin bar at its step. Should clamp, e.g. `Math.max(1, length * stepWidth - GAP)`.
- evidence: read
- severity: low
- fix: apps/site/demos/score/scoreRoll.ts
- size: line
- cause: unclamped width
- confidence: likely

## visualOrder re-implements the shaper's RTL cluster reversal instead of sharing it
- where: apps/site/demos/shapedVisualOrder.ts:15 (reverseClusters)
- scenario: `packages/text-shaping/src/shaper.ts:188-195` reverses an RTL run's clusters (visual → logical) with the same loop; the demo keeps its own copy for logical → visual. The same decision — what a cluster is and how its glyphs stay ordered — is answered in two places, so a change to cluster grouping in the shaper (e.g. marks merged into their base's cluster) leaves the demo reordering differently from the shaper.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts, apps/site/demos/shapedVisualOrder.ts
- size: function
- cause: duplicated helper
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
