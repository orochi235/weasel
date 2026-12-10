## A triangle with a non-finite area ratio is painted by neither the area fill nor the turned-over fill, and is left out of the inverted count
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:84 (meshCommands)
- scenario: a trace step whose vertices contain NaN (a solve round that diverges) gives `ratio[t] = NaN`. `areaColor(NaN)` returns INVERTED, so the triangle is skipped from the color bins, but `flipped` filters `ratio[t] <= 0`, which is false for NaN, so it is not drawn magenta either. `meshModelOf` counts `inverted` and `invertedOnOutline` and `backwardCommands` rings with the same `<= 0` test, so the readout says 0 turned over while the legend's rule (`areaColor`) calls the triangle turned over. One test should answer "turned over" everywhere: `!(ratio > 0)`.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts, apps/site/demos/pinWarpSolverLab/meshModel.ts
- size: line
- cause: two predicates for "turned over" (`!(r > 0)` vs `r <= 0`)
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
