# Findings: paint-kinds

## A gradient's `colorOf` picks the first of tied lowest-offset stops, while the ramp draws the last of them
- where: packages/paint-kinds/src/paintKinds.ts:96 (firstStop)
- scenario: a linear gradient with stops `[{offset:0,color:'#f00'},{offset:0,color:'#00f'},{offset:1,color:'#0f0'}]` (a hard break at the start). `sampleResolvedStops` (packages/paint/src/gradient.ts:58-62) gives the last stop at a shared offset, so the gradient's start reads blue. `firstStop` keeps the first with strict `<`, so `colorOf` answers red. The SVG fallback color (`paintFallback` in packages/svg/src/paintServers.ts) and fallback swatches then show a color the gradient never draws at its start. It should pick the last stop among those tied at the minimum offset (`<=`).
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: line
- cause: tie-break disagrees with the sampler
- confidence: sure

## A gradient seeded from an off-white color ramps to white and comes out nearly invisible
- where: packages/paint-kinds/src/paintKinds.ts:107 (twoStopRamp)
- scenario: `getPaintKind('linear-gradient').seed('#fafafa')` (or `#fffffe`, or the `#f5f5f5` common in palettes) returns stops `#fafafa → #ffffffff`, because the contrast check only matches channels exactly equal to 1. The seeded gradient looks like a flat fill, which defeats the stated purpose ("white reads against any hue; against white itself, black does"). The check should use a lightness threshold, not exact white.
- evidence: read
- severity: low
- size: line
- cause: exact-equality white test
- confidence: likely

## Files read
packages/paint-kinds/src/icons.gen.ts
packages/paint-kinds/src/icons.table.ts
packages/paint-kinds/src/index.ts
packages/paint-kinds/src/mesh.ts
packages/paint-kinds/src/meshKind.ts
packages/paint-kinds/src/meshKindLazy.ts
packages/paint-kinds/src/paintKindEntry.ts
packages/paint-kinds/src/paintKinds.ts
packages/paint-kinds/src/react.ts
packages/paint-kinds/src/svgNative.ts
packages/paint-kinds/src/test-seams.ts
packages/paint-kinds/src/tileSvg.ts
packages/paint-kinds/src/usePaintKinds.ts

<!-- done: 2 findings, files read: 13 -->
