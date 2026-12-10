## visualOrder reverses European digits inside a right-to-left run
- where: apps/site/demos/shapedVisualOrder.ts:40 (visualOrder / reverseClusters)
- scenario: shape the Arabic string `'12 بَ'`. text-shaping's `scriptPieces` puts the whole string in one `rtl` piece (packages/text-shaping/src/scripts.test.ts:43), so every glyph, the digits included, arrives with `rtl: true` in logical order. `visualOrder` reverses every cluster of that run, so the pen draws "21" where bidi (digits at an even embedding level) draws "12". Numbers inside Arabic or Hebrew text are ordinary input. The demo's current sample strings have no digits beside RTL text (searched TextShapingDemo.tsx), so today it shows up only for new samples or other callers.
- evidence: read
- severity: low
- fix: apps/site/demos/shapedVisualOrder.ts
- size: function
- cause: direction taken from piece-level `rtl` only, no weak-type (EN/AN) level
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
