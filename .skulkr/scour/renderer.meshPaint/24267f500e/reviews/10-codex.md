## Mesh bake cleanup retains the first frame that draws a mesh
- where: packages/renderer/src/meshPaint/meshPaint.ts:233 (cacheFor)
- scenario: Draw a mesh for the first time in a renderer's ID frame, then discard that frame and draw normally. The lifetime's cleanup closes over the entire first PaintBindContext and its frame-bound accessors, keeping the DrawContext and its ID frame reachable until renderer release. Texture cleanup only needs the GPU deletion function and the lifetime handle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup captures a frame-scoped context
- confidence: sure

## Reordering touching bands changes the baked colors next to their seam
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake two solid touching bands made by meshFromStops, red on the left and blue on the right, with the hard stop at 10/31 and a 32-texel bake. The patches cover disjoint sides of texel column 10. The second band replaces the displayed side, so column 10 is blue in one patch order and red in the reverse order. Bilinear filtering carries that difference into fragments strictly inside the two bands, even though reversing draw order should only affect a point where they overlap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge texel displays a side chosen by patch order
- confidence: sure

## A collapsed patch introduces colors into the converted gradient
- where: packages/renderer/src/meshPaint/meshPaint.ts:181 (meshStops)
- scenario: Add a collapsed blue patch along x=2..3 to a solid red patch covering x=0..1, then switch the mesh to a linear gradient with withPaintKind. The renderer skips the collapsed patch, but meshStops uses its corners both to place the red stops and to add blue stops. The resulting gradient contains a red-to-blue transition even though the source only showed red. An unreadable corner color can likewise enter the new ramp from a patch the renderer skipped.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: geometric validation substitutes for the renderer's drawable-patch filter
- confidence: sure

## Clipping an OKLCH ramp to the mesh box changes its interior blend
- where: packages/renderer/src/meshPaint/meshPaint.ts:158 (meshFromStops)
- scenario: Convert a horizontal OKLCH ramp with red at -1 and blue at 1, using the default shorter hue direction and no easing. The source interpolates the original OKLCH chroma and maps each sample into sRGB. The mesh stores the already gamut-mapped and byte-rounded magenta at 0 as a fresh endpoint, then interpolates from its reduced chroma to blue. The box edge matches the sampled color, but the rest of the band follows a different chroma trajectory.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: gamut-mapped edge samples reused as interpolation endpoints
- confidence: likely

## Disjoint narrow wedges can double-composite at a shared tip
- where: packages/renderer/src/meshPaint/patchRaster.ts:101 (PatchRaster.compositePatch)
- scenario: Bake two half-alpha straight-sided patches whose corner walks are [(0,0),(1,0.125),(2,0.375),(1,0.25)] and [(0,0),(1,0.25),(2,0.625),(1,0.375)], with another patch at [1,2] × [1,2] keeping the overall bake box square. The first two patches meet without overlapping. At the texel centered on (0,0), both wedges miss all four side directions and assign their fallback to the same side. The second patch composites over the first on that side and the tip texel becomes roughly 75% opaque, giving a dark bump where adjacent half-alpha patches should stay at 50%.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback direction treated as actual side coverage
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 5 findings, files read: 7 -->
