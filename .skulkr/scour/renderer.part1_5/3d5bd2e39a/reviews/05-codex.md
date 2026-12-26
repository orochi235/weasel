## Separating a marker's own paint from its line paint reverses the fill and outline in PDF
- where: packages/renderer/src/markerCommands.ts:125 (placedMarkerCommands)
- scenario: Export a stroke with a linear gradient and a closed arrowhead with a white fill and an outline in the line's paint. The documented `'own'` split puts the outline in the stroke silhouette and returns the fill separately. PDF writes that silhouette first, then the fill, so the fill covers the inner half of the outline. The renderer draws the white fill first and the full outline over it.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts, packages/stroke/src/headParts.ts
- size: design
- cause: paint-frame filtering splits a single head across paint passes
- confidence: sure

## Marker command helpers accept unresolved pixel sizes without the scale they need
- where: packages/renderer/src/markerCommands.ts:109 (placedMarkerCommands)
- scenario: Pass a draw command's stroke with `markerEnd: { key: 'arrow', size: { px: 8 } }` and render the returned commands under a 2× transform. The supplied stroke satisfies the helper's signature. Its marker size is resolved at the default scale of 1, so the arrow's unit is 16 screen pixels. Drawing the original stroke resolves its marker unit to 8 screen pixels. The helpers should require the numeric marker sizes produced by `resolveStrokeLengths`, or resolve the sizes with a supplied transform.
- evidence: read
- severity: low
- fix:
- size: design
- cause: raw stroke type on a resolved-length entry point
- confidence: sure

## A one-device-pixel mesh patch can disappear entirely at the texture size cap
- where: packages/renderer/src/meshPaint/bake.ts:130 (bakeMesh)
- scenario: Draw an opaque one-pixel vertical patch at x = 100.5 through 101.5 in a mesh whose other patches put the box at x = 0 through 4094, at one device pixel per paint unit. The renderer caps the texture at 2048, so the bake samples centers at paint x = 0, 2, 4, and so on. No triangle in the stripe reaches any center, so the stripe contributes zero color and coverage even for the device pixel centered at x = 101. The bake should retain that patch's contribution through area coverage or another minification path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: point-sampled coverage at capped bake resolution
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 3 findings, files read: 7 -->
