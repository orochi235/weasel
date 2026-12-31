## A placed screen-sized marker outline is snapped again at a different width
- where: packages/renderer/src/markerCommands.ts:146 (placedDraw)
- scenario: Resolve a 10 px marker with a line-painted outline 0.1 marker units wide under a nonuniform transform with geometric-mean scale 1.1. The live renderer applies the marker's placement transform to its numeric outline width. Rendering the commands returned by placedMarkerCommands at that same transform resolves the new px outline width again, using the roughly 1 px outline to pick the scale bucket. The two commands draw different outline widths even though they use the same head placement and paint.
- evidence: read
- severity: low
- fix: packages/renderer/src/markerCommands.test.ts
- size: function
- cause: re-quantizing a width that was resolved with the marker
- confidence: sure

## A curved boundary can crack where one patch meets two others
- where: packages/renderer/src/meshPaint/bake.ts:124 (bakeMesh)
- scenario: Fill both sides of a bowed cubic boundary with the same opaque color. Use one patch along the whole edge on the left and two on the right, with the same cubic split exactly in half. A 33 × 33 bake uses 24 subdivisions for each patch. The two right-side half-edges have twice as many chords per unit of the shared curve as the left side. For a boundary bowing to the right, a texel center between the coarse and fine chords receives no color from either side, leaving a transparent texel inside a continuous fill. For example, use x = c + 0.4y(1 − y) for the edge and choose c so that x = 0.5 at y = 1/32 lies between the two chord approximations.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.test.ts
- size: design
- cause: independently tessellating a shared curved edge
- confidence: sure

## A narrow band can disappear entirely from a mesh bake
- where: packages/renderer/src/meshPaint/bake.ts:115 (bakeMesh)
- scenario: Convert a ramp with a hard red band from 49.98% to 50.02% and black on both sides using meshFromStops. Show its midpoint at a zoom where the full mesh is 8,192 device pixels wide. The renderer caps the bake at 2,048 texels per side. The centers nearest the midpoint sample about 49.9756% and 50.0244%, so neither falls in the red patch. The rendered image loses a band that should span over three device pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts, packages/renderer/src/meshPaint/bake.test.ts
- size: design
- cause: sampling patch coverage only at texel centers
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
