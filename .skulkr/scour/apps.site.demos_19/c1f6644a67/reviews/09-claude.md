## visualOrder reverses the digits of a number inside right-to-left text
- where: apps/site/demos/shapedVisualOrder.ts:43 (visualOrder)
- scenario: text-shaping's `scriptPieces` cuts `'12 بَ'` as one `rtl` piece (packages/text-shaping/src/scripts.test.ts:43), so the shaper flags the digit glyphs `rtl: true`, in logical cluster order. `visualOrder` puts every cluster of an rtl level through `reverseClusters`, so the line comes out left to right as `بَ 21` when it should read `بَ 12`. European digits keep left-to-right order even inside an RTL run (UBA rule I2). The demo's fixed samples contain no digits, so the demo itself never hits this; the function's doc promises general bidi ordering.
- evidence: read
- severity: low
- fix: apps/site/demos/shapedVisualOrder.ts
- size: function
- cause: the rtl flag is taken as the embedding level; numbers are never split into a level of their own
- confidence: likely

## makeGraph never returns when a size asks for more links than its node pairs allow
- where: apps/site/demos/forceGraph/graph.ts:52 (makeGraph)
- scenario: `makeGraph({ count: 5, links: 11, … })`, or any `count < 2` with `links > 0`. The loop runs `while (links.length < size.links)`, and after all `count·(count−1)/2` distinct pairs are used every draw hits `seen` and `continue`s, so the page hangs. `GraphSize` and `makeGraph` are exported, but the built-in `GRAPH_SIZES` are all well inside the limit.
- evidence: read
- severity: low
- size: line
- cause: link count not clamped to count·(count−1)/2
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
