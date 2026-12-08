## Built-in tile resolution accepts an infinite size that custom rasterization rejects
- where: packages/renderer/src/patterns/tileGeometry.ts:30 (tileSize)
- scenario: A positive infinite size from a computed scale reaches a hatch paint → tileSize clamps it to 2048 before rasterizeTile can reject it, allocating and drawing a full tile. Passing the same size to createTilePattern returns null without allocating.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clamping before finite-size validation
- confidence: sure

## Wide translucent hatch lines introduce a seam at the tile edge
- where: packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals)
- scenario: A hatch with size 5, lineWidth 12 and color rgba(0,0,0,0.5) emits only the x+y=0, 5 and 10 lines. Just inside the left edge near y=0, the first two lines reach the sample. Just inside the right edge at the same height, all three reach it. The omitted x+y=-5 copy would reach the left sample too, so wrapping the bitmap jumps between different alpha levels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed three-line neighborhood regardless of stroke width
- confidence: sure

## Infinite hatch width produces no raster lines and invalid SVG stroke widths
- where: packages/renderer/src/patterns/tileGeometry.ts:142 (forwardDiagonals)
- scenario: A computed lineWidth of Infinity passes the positive-width check and makes the endpoints infinite. Canvas ignores the non-finite path coordinates, while the SVG serializer receives invalid geometry and stroke widths. Both paths should receive an empty shape list for a width neither can draw. Backward diagonals have the same guard.
- evidence: read
- severity: low
- fix:
- size: line
- cause: width check accepts positive infinity
- confidence: sure

## Invalid negative tile sizes can generate hundreds of thousands of SVG shapes
- where: packages/renderer/src/patterns/tileGeometry.ts:59 (tileGeometry)
- scenario: A chunks tile with size -2048, the default density and chunk size, and no background produces over 163,000 rectangles with negative dimensions. The scatter count squares the negative size, and the full-coverage shortcut then always succeeds. SVG export and swatch generation build markup for all of them even though the raster path rejects the size without drawing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry generation skips the raster path's positive-size guard
- confidence: sure

## Translucent dots become lighter when the radius grows past the coverage shortcut
- where: packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)
- scenario: For size 6 and color rgba(0,0,0,0.5), increasing radius from 4.2 to 4.3 changes the midpoint of each tile edge from two overlapping dots at alpha 0.75 to one rectangle at alpha 0.5. Increasing the radius should preserve or increase coverage at an already-covered point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-tile shortcut drops the overlap multiplicity of periodic circles
- confidence: sure

## Drawing a runtime bitmap as an image pattern keeps the bitmap alive after its caller drops it
- where: packages/renderer/src/patterns/resolveImage.ts:34 (sync)
- scenario: A caller uses bitmapSrc to show successive runtime snapshots as a repeating image fill and drops its reference to each previous ImageBitmap. The bitmap-name table holds those snapshots weakly, but sync registers every one as a strongly held texture source. Switching fills leaves each old source and registry key live until an explicit releaseImage, and the decoded-image budget never sees locally minted names.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts, packages/renderer/src/images/bitmapNames.ts
- size: design
- cause: strong registry ownership of a weakly named image source
- confidence: sure

## Extra serialization fields can make two different tiles resolve to the same texture
- where: packages/renderer/src/patterns/resolveSpec.ts:52 (specId)
- scenario: A consumer's hatch wrapper adds an enumerable toJSON method that returns a resource id for document serialization. Two structurally valid hatch specs with different colors and the same toJSON result get the same texture id, so the second uses the first color. After eviction the id parses as a resource id and cannot revive either tile.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache identity serializes arbitrary enumerable properties of the caller object
- confidence: sure

## Custom tile callbacks receive an offscreen canvas under an HTML canvas type
- where: packages/renderer/src/patterns/rasterizeTile.ts:21 (rasterizeTile)
- scenario: A custom tile callback uses the declared CanvasRenderingContext2D type to call oc.canvas.toDataURL() to capture a preview of its tile. The call typechecks but throws because oc.canvas is an OffscreenCanvas. The callback type should expose the context and canvas it actually receives.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/index.ts
- size: function
- cause: cast between incompatible canvas context types
- confidence: sure

## Files read
packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 8 findings, files read: 9 -->
