# Findings: paint-kinds

## A gradient's `colorOf` reports the first-written of several stops sharing the start offset, while the sampler draws the last of them
- where: packages/paint-kinds/src/paintKinds.ts:96 (firstStop)
- scenario: a radial or conic gradient with stops `[{offset:0,color:red},{offset:0,color:blue},{offset:1,color:white}]` (a hard break at the start). `sampleResolvedStops` (packages/paint/src/gradient.ts:59-63) skips the pair whose `hi.offset` equals `t` and returns the last stop at offset 0, so `t = 0` draws blue; radial/conic never sample `t < 0`, so red is never painted. `firstStop` keeps the first stop at the lowest offset (`<` not `<=`) and returns red, so the SVG fallback color and a fallback swatch show a color the gradient never draws.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: line
- cause: tie at the minimum offset broken the opposite way from the sampler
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

<!-- done: 1 findings, files read: 13 -->
