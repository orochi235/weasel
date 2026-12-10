# Findings: apps.site.demos.part6_3

## A triangle whose area ratio is NaN is left unfilled: the area pass treats it as turned over, but the turned-over pass does not
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:84 (meshCommands)
- scenario: a solver step whose vertices hold NaN (a degenerate pin set that makes the solve diverge) gives `ratio[t] = NaN`. `areaColor` answers `!(ratio > 0)` → INVERTED, so line 84 leaves the triangle out of every area bin. The turned-over pass on line 89 filters `ratio[t] <= 0`, which is false for NaN, so the triangle gets no magenta fill either. It shows as a hole in the mesh, and `meshModelOf` (`ratio[t] <= 0`) leaves it out of the "Turned over" count. One test, `!(ratio > 0)` or `<= 0`, should decide "turned over" in all three places.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts, apps/site/demos/pinWarpSolverLab/meshModel.ts
- size: line
- cause: two tests answer "turned over" and disagree on NaN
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
