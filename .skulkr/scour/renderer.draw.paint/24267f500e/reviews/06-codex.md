## A rotated minified image can lose mipmap filtering in auto mode
- where: packages/renderer/src/draw/image.ts:29 (isMinified)
- scenario: Draw a 256 × 256 checkerboard into a 100 × 256 image quad at device scale 1. The unrotated draw selects mipmaps. Rotate the quad 45 degrees and, although the short axis still packs 2.56 texels per device pixel, both tested screen-axis footprints fall to about 1.94, so auto mode drops to bilinear filtering and the checkerboard can alias.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum column length substitutes for maximum directional stretch of the inverse mapping
- confidence: sure

## A registered paint can sample the wrong ramp when it binds two ramps
- where: packages/renderer/src/draw/paintBind.ts:45 (paintBindContext)
- scenario: Register a paint that blends two color ramps and calls ctx.ramp for both in bind. Fill the current atlas with distinct ramps, then have the paint look up an existing ramp followed by a new one. The second call doubles the atlas height on growth. The first returned texture still identifies that atlas, but the first returned v now samples a different row. Both v values need to describe the atlas as it stands at the draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GradientRampAtlas.ts, packages/renderer/src/paintKindTypes.ts
- size: design
- cause: normalized ramp coordinates escape before the binding finishes changing the atlas
- confidence: sure

## Retained image draws lose the bitmap's measured display size on cache hits
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Render a small SVG image inside a retained group and render the identical group on subsequent frames. The first draw records the image's actual device-pixel extent through drawImage. On every reuse the source is recorded with the default infinite extent. When the vector raster cache checks whether it can remove a previously learned raster-size floor, this small retained image counts as still needing the floor indefinitely.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained dependencies carry source identity without display size
- confidence: sure

## Reusing a retained pattern stops requesting the raster size its tile needs
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Use a URL-backed SVG as a large repeating tile in a retained group and as a small ordinary image elsewhere. On a redraw the pattern calls noteTextureDrawnAt, which requests a raster sized for the large tile through resolveImage.ts. On retained hits only the bitmap is marked drawn. The smaller image can request a downsize without the large pattern reasserting its demand. When the replacement lands, it invalidates the retained pixels and the pattern has to paint from the small raster while requesting another larger one.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/patternBatch.ts
- size: design
- cause: retained dependencies omit the texture owner and tile footprint needed to replay raster demand
- confidence: likely

## Files read

packages/renderer/src/draw/image.ts
packages/renderer/src/draw/mesh.ts
packages/renderer/src/draw/modelScale.ts
packages/renderer/src/draw/paintBind.ts
packages/renderer/src/draw/pathPaint.ts
packages/renderer/src/draw/patternBatch.ts
packages/renderer/src/draw/quad.ts
packages/renderer/src/draw/retained.ts
packages/renderer/src/draw/scratchPass.ts
packages/renderer/src/draw/stencil.ts

<!-- done: 4 findings, files read: 10 -->
