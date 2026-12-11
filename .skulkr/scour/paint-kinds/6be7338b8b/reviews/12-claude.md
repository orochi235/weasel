# Findings: paint-kinds

## `seedTile('chunks')` seeds a fully transparent ground, so the seeded scatter has no background, contrary to its own comment
- where: packages/paint-kinds/src/paintKinds.ts:76 (seedTile)
- scenario: an editor switches a solid `#3366ff` to the Chunks kind → `seedTile('chunks', '#3366ff')` returns `{ kind: 'chunks', color: '#3366ff', bg: '#00000000', units: 'bounds' }`. `tileGeometry` (packages/renderer/src/patterns/tileGeometry.ts:87) pushes a full-tile rect of `#00000000`, which is alpha 0, so the result looks exactly like omitting `bg` (which `TilePatternSpec` documents as "Omit for a transparent tile background"). The comment says the seed adds a background because without one the scatter "reads as loose specks on whatever sits beneath", and that is what the user sees. It should seed an opaque ground (e.g. a contrasting color derived from `color`, as `twoStopRamp` does for gradients). The SVG export also carries a useless transparent `<rect>` in every chunks tile.
- evidence: read
- severity: medium
- fix: packages/paint-kinds/src/paintKinds.ts
- size: line
- cause: bg alpha is zero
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
