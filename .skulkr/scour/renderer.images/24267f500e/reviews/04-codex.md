## Failed image entries can accumulate without a bound
- where: packages/renderer/src/images/imageCache.ts:194 (startLoad)
- scenario: A long-lived canvas visits many distinct broken image URLs. Every failure retains its source string and error entry indefinitely, even in a cache with a small byte budget, because budget enforcement only considers entries with bitmaps. Bound the negative cache while preserving coalescing and avoiding rapid retries.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: failed entries are exempt from eviction
- confidence: sure

## A stale SVG decode can delete a replacement decode
- where: packages/renderer/src/images/imageLoader.ts:45 (decodeVector)
- scenario: Start loading an SVG, release it before decoding finishes, and request it again. If the first decode rejects after the replacement starts, its rejection handler deletes the replacement promise. The replacement can still land, but the next zoom-induced rasterization starts a redundant decode and may fail if the URL is now unavailable.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: rejection cleanup has no promise identity check
- confidence: sure

## Flat marker commands resolve marker paint in a different frame than the renderer
- where: packages/renderer/src/markerCommands.ts:36 (headCommands)
- scenario: Ask the exported markerDrawCommands for a custom arrow with its own horizontal bounds-relative gradient on a vertical line. The returned command resolves the gradient against the already rotated head's axis-aligned bounds, leaving the gradient horizontal. The renderer and placedMarkerCommands resolve against the unplaced head and rotate the gradient with it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts
- size: design
- cause: paint resolution happens after marker placement
- confidence: sure

## Translucent patch outlines erase the patch beneath them
- where: packages/renderer/src/meshPaint/bake.ts:162 (composite)
- scenario: Bake an opaque rectangular patch and then a half-transparent smaller rectangle fully inside it, with an edge on a texel center. Interior texels of the small rectangle composite over opaque color, but its boundary texels replace the opaque base with half-transparent color. Those edges should composite too because they do not join another patch edge.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: seam suppression applies to every outline without checking what is underneath
- confidence: sure

## A one-texel mesh bake returns a fully transparent bitmap
- where: packages/renderer/src/meshPaint/bake.ts:94 (bakeMesh)
- scenario: Ask the exported bakeMesh for a 1×1 swatch of a solid red rectangular patch. Both texel coordinate scales are zero, so all triangles collapse at the sole texel center and fillTriangle skips them. A one-texel swatch should retain the red color.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: center-to-center mapping degenerates at size one
- confidence: sure

## A shared SVG can keep a bitmap too wide for a newly opened renderer
- where: packages/renderer/src/images/imageCache.ts:223 (maybeReraster)
- scenario: An SVG is already cached at 8192×1024. A renderer with a 4096 texture-side limit opens and asks to draw it at 4096×512. The new cap requests half the current scale, but shrinking is skipped because it requires a fourfold reduction. The cache keeps returning a bitmap the new renderer cannot upload. A capability-driven shrink needs to take precedence over zoom hysteresis and the saved floor.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: texture-cap reduction goes through optional shrink policy
- confidence: sure

## A single zoom reversal can permanently pin an oversized SVG raster
- where: packages/renderer/src/images/imageCache.ts:221 (maybeReraster)
- scenario: In one viewer, draw a 512×512 SVG at 64×64 until it shrinks, zoom back to 512×512, then leave it at 64×64 again. The first reversal sets a permanent floor of 512×512, so the active source stays at 64 times the small raster's byte size even though no consumer still needs the larger one.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: historical demand is treated as live demand indefinitely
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

<!-- done: 7 findings, files read: 9 -->
