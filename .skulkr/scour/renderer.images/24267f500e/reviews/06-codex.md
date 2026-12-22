## A released SVG's decode rejection removes its replacement decode
- where: packages/renderer/src/images/imageLoader.ts:45 (decodeVector)
- scenario: Request an SVG, release it while decoding, and request it again. If the first decode subsequently rejects, it deletes the second decode's memo entry. The second decode can still succeed, but the next size change decodes the SVG again instead of reusing the successful image.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: rejection cleanup does not check promise identity
- confidence: sure

## One zoom-out and zoom-in can permanently pin a large SVG raster
- where: packages/renderer/src/images/imageCache.ts:221 (maybeReraster)
- scenario: Draw a 512 × 512 SVG at 2048 × 2048, zoom out until its raster shrinks to 512 × 512, and zoom back in once. The growth sets the floor to 4. All subsequent zoom-outs leave the 16 MiB raster in place even if this is the only view and stays zoomed out indefinitely. A historical zoom should not stand in for a simultaneous large consumer.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: lifetime floor inferred from a single growth after shrink
- confidence: sure

## Image read collection silently loses reads after an await
- where: packages/renderer/src/images/imageReads.ts:15 (imageReadsDuring)
- scenario: Call the public helper with an async planning callback that awaits asset metadata and then calls getImageBitmap. The callback typechecks, but the returned srcs is already empty and the collector has been removed when the lookup runs. The synchronous collector's signature should reject this callback if it cannot report its reads.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: unconstrained callback result on a synchronous collector
- confidence: sure

## Public marker command helpers disagree on the orientation of a head's own paint
- where: packages/renderer/src/markerCommands.ts:36 (headCommands)
- scenario: Give an auto-oriented arrow a bounds-relative left-to-right gradient and draw a vertical line. markerDrawCommands resolves the gradient against the already rotated head, so it still runs horizontally. placedMarkerCommands resolves the same gradient in the head's frame and rotates it with the arrow, so it runs vertically. Consumers generating marker commands through the former helper get a different appearance from the renderer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts, packages/renderer/src/markerCommands.test.ts
- size: design
- cause: own paint resolved in different coordinate frames
- confidence: sure

## Translucent patch outlines erase unrelated paint underneath
- where: packages/renderer/src/meshPaint/bake.ts:162 (composite)
- scenario: Bake an opaque blue square with a smaller translucent red square centered inside it. Choose bounds and a bake size that place the smaller square's edges on texel centers, such as inset 0.25 on each side at size 33. Interior texels blend over the blue, but edge texels replace the blue with translucent red, leaving a visible seam. Only coincident shared patch boundaries need the seam exception.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: replacement applied to every outline regardless of underlying coverage
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 5 findings, files read: 9 -->
