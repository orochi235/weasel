## A disabled marker outline still resolves its paint
- where: packages/renderer/src/markerCommands.ts:61 (shapeDrawsFor)
- scenario: Register a marker with a visible fill and a zero-width outline whose paint uses a lazy kind. Drawing the marker requests the outline's kind and marks the visible fill's draws unresolved while that kind is pending. The same marker with its outline omitted can cache the fill immediately. A zero-width outline should neither resolve paint nor affect whether the fill can be cached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paint resolution precedes the outline width check
- confidence: sure

## Mesh baking can erase a narrow patch along its entire length
- where: packages/renderer/src/meshPaint/bake.ts:122 (bakeMesh)
- scenario: Bake a unit-square blue patch with a red rectangular patch above it spanning x = 0.327 to 0.352 and the full height. A mesh drawing 32 device pixels wide uses a 32-texel bake. The nearest sample columns are x = 10/31 and x = 11/31, both outside the red patch, so the entire strip disappears. It covers 0.8 device pixels across its full height and should contribute red in proportion to coverage. The same failure can erase narrow bands produced by meshFromStops.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only rasterization drops patches between sample columns
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 2 findings, files read: 7 -->
