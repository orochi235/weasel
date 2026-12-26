## Marker paint is cached before its bounds conversion is available
- where: packages/renderer/src/markerCommands.ts:28 (resolvePaint), packages/renderer/src/markerCommands.ts:61 (shapeDrawsFor)
- scenario: Load a document whose carried arrowhead has its own bounds-relative mesh gradient, with the mesh kind declared through a lazy loader. On the first draw, commandPaint starts the load and returns the paint with its bounds coordinates still unconverted. shapeDrawsFor calls that resolved, so cachedMarkerHeads retains the command for the same path and stroke. When the mesh kind lands, the renderer redraws the cached command with the unconverted 0–1 patch instead of mapping it over the arrowhead's box. A head first drawn after registration gets the correctly converted paint.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/markerCommandCache.ts, packages/renderer/src/paintToLocalUnits.ts
- size: function
- cause: unresolved bounds mapping marked cacheable
- confidence: sure

## Marker command helpers accept screen sizes that they interpret as world sizes
- where: packages/renderer/src/markerCommands.ts:109 (placedMarkerCommands)
- scenario: Pass a draw command's stroke with markerEnd set to { key: 'circle', size: { px: 12 } } and a resolved numeric shaft width to the documented markerDrawCommands helper, then render the returned commands at 2× zoom. With no spaces supplied, markerPlacements resolves the marker at scale 1 and puts 12-world-unit heads in the result, twice their intended screen size. Rendering the original command runs resolveStrokeLengths and produces a 12-pixel marker. The helper needs either the transform to resolve the stroke or an input type requiring an already-resolved marker size.
- evidence: read
- severity: medium
- fix: packages/p-touch/src/lbx/shapes.ts, docs/guide/content/reference/04-drawing/01-draw-commands.md
- size: design
- cause: unresolved stroke accepted by a placement helper
- confidence: sure

## PDF paints the inside half of a line-painted marker outline underneath the marker fill
- where: packages/renderer/src/markerCommands.ts:125 (placedMarkerCommands)
- scenario: Give an arrowhead an opaque white own fill and a thick outline in the line's paint, then export a gradient stroke to PDF. drawsFor orders the fill before the outline on canvas. The command split for paints='own' drops the outline from that sequence and PDF draws it in the shaft silhouette before the returned fill. The marker fill covers the inside half of the outline, producing a thinner border than on canvas. The shaft can use its outline fallback while the marker parts retain their fill-then-outline order.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts
- size: design
- cause: paint-frame partition changes marker compositing order
- confidence: sure

## Mesh bakes can erase an accent patch that spans visible device pixels
- where: packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)
- scenario: Render a mesh with an opaque blue rectangular base covering a 4096-device-pixel width and an opaque red full-height patch from x=0.25 to x=1.75 in that base's coordinates. The renderer caps the bake at 2048 texels. The first two sample positions are at x=0 and x=4096/2047, so the red patch claims no texel in any row. Both device-pixel centers at x=0.5 and x=1.5 lie inside the red patch, yet the output is blue throughout. Coverage sampling across a texel footprint would preserve a contribution from the stripe.
- evidence: read
- severity: low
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

<!-- done: 4 findings, files read: 7 -->
