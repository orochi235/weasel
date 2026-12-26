## Splitting a mixed-paint marker can put its fill over its outline in PDF
- where: packages/renderer/src/markerCommands.ts:125 (placedMarkerCommands)
- scenario: Export a gradient stroke with a triangle marker that has an opaque red fill of its own and a thick outline in the line's paint. PDF takes the non-native stroke path and requests only the marker's own paint. The filter leaves the outline in the shaft outline drawn first, so the red fill hides the inside half of the ring. The renderer draws the fill first and the whole ring over it.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts, packages/stroke/src/headParts.ts
- size: function
- cause: marker parts partitioned by paint frame across draw order
- confidence: sure

## A nonempty mesh patch can disappear between bake texel centers
- where: packages/renderer/src/meshPaint/bake.ts:127 (bakeMesh)
- scenario: Convert a ramp with hard breaks at 49.9% and 50.1% into a mesh using meshFromStops, giving the band between them a contrasting opaque color. In a 256-wide bake the bounding box spans 255 sample intervals and the closest centers are at 127/255 and 128/255. No center lies inside the band, so none of its triangles paints a texel. The band is absent even though it has positive area and can be visible when the bake is magnified.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only sampling drops subtexel patches
- confidence: sure

## A zero-width outline produces a marker command with no ink
- where: packages/renderer/src/markerCommands.ts:71 (drawsFor)
- scenario: Give an unpainted stroke a marker with fill set to 'none' and a red outline whose width is 0, for example to turn the outline off. placedMarkerCommands still emits a group in 'own' mode because drawsFor tests the paint and outline object but does not test the effective width. The renderer skips the zero-width stroke, so callers checking for actual marker draws get a false positive. The P-touch rectangle exporter uses that check to choose between an editable native rectangle and a raster fallback.
- evidence: read
- severity: low
- fix: packages/renderer/src/markerCommands.ts
- size: line
- cause: outline admitted without checking whether its width paints
- confidence: sure

## The benchmark can consume the next flag as the output filename
- where: packages/renderer/src/markerStrokes.bench.ts:19 (arg)
- scenario: Run the benchmark with an accidentally empty unquoted output variable before --samples 1. It treats --samples as the filename and appends results to a file named --samples. If --out is last with its value missing, the run instead exits successfully without writing the requested results. A present flag that requires a value should reject the invocation before measuring.
- evidence: read
- severity: low
- fix: packages/renderer/src/markerStrokes.bench.ts
- size: function
- cause: unchecked positional lookup for option values
- confidence: sure

## Files read
packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 4 findings, files read: 7 -->
