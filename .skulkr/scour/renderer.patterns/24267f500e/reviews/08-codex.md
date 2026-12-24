## Released image-pattern URLs remain tracked until an unrelated cache notification
- where: packages/renderer/src/patterns/resolveImage.ts:39 (sync)
- scenario: Draw a batch of distinct URL patterns with decoding in progress, then remove them and call releaseImage for each. Their outstanding loads are abandoned and their completion handlers skip notification. The module-level seen set retains every removed URL indefinitely if no subsequent image lands. Releasing an image should also release the pattern owner's tracking entry.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: release bypasses the notification that prunes tracking
- confidence: sure

## A temporary 2D canvas allocation failure suppresses the same tile after recovery
- where: packages/renderer/src/patterns/resolveSpec.ts:123 (build)
- scenario: Resolve a hatch while an offscreen canvas cannot acquire a 2D context. After canvas resources become available again, resolve the same hatch. Its cached failure still returns null because the OffscreenCanvas constructor has the same identity. The fill stays missing even when other newly resolved hatches rasterize successfully.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/rasterizeTile.ts
- size: design
- cause: transient rasterization failure cached as deterministic
- confidence: likely

## Drawing hatch geometry on a reused canvas picks up the previous stroke dash
- where: packages/renderer/src/patterns/tileGeometry.ts:196 (drawTileShapes)
- scenario: A canvas swatch consumer draws a dashed selection border, then uses drawTileShapes on the same context for a hatch. The hatch uses the border's dash array, so its solid diagonals become broken and disagree with SVG and the fresh offscreen raster. The helper should draw the solid strokes represented by the tile geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited stroke state overrides tile geometry
- confidence: sure

## Renderer options accept configurations with no drawing surface
- where: packages/renderer/src/rendererTypes.ts:92 (WeaselRendererOptions)
- scenario: A consumer forwards an optional canvas prop as { canvas, width, height, dpr } while the canvas ref is still undefined. This typechecks, but the constructor routes to openWebGL and throws because there is no context or canvas. The options type should require a WebGPU surface, WebGL context, or canvas.
- evidence: read
- severity: low
- fix:
- size: design
- cause: every drawing surface input is optional
- confidence: sure

## The pick threshold documentation equates alpha with geometric coverage
- where: packages/renderer/src/rendererTypes.ts:35 (RenderIdsOptions)
- scenario: A caller uses minAlpha: 0.5 following the documented pixel-center rule on a rectangle painted at 25% opacity. Pixels deep inside the rectangle have alpha below 0.5 and receive no id despite their centers being covered. The pixel-center approximation needs to be qualified for opaque paint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description omits paint and group opacity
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

<!-- done: 5 findings, files read: 9 -->
