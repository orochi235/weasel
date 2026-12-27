## A failed first mesh upload marks the mesh as recurring
- where: packages/renderer/src/cache/GLMeshCache.ts:122 (uploadRecurring)
- scenario: A mesh's first transient upload throws during buffer or geometry creation. Retrying the same mesh after the allocation failure takes the persistent path even if this is its first successful sighting and it is drawn only once. Its resources now wait for GC instead of being freed at frame end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sighting recorded before upload succeeds
- confidence: sure

## Marker placements reuse the wrong curve flattening when vertex widths are enabled
- where: packages/renderer/src/cache/markerCommandCache.ts:112 (cachedMarkerHeads)
- scenario: Draw a curved path with a screen-sized stroke under a nonuniform transform and a built-in arrow, then add a vertex-width array whose widths equal the base width. The base and widest widths stay the same, so the marker cache keeps the existing polylines and placements. Under a stretch, strokeFlattening uses a different offset when vertex widths are present even at the same widest width, so a fresh draw can place and turn the marker differently along the curve.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flattening key omits whether vertex widths are present
- confidence: sure

## A renderer with no cached copy tries to upload a registered image after its reload fails
- where: packages/renderer/src/cache/GLTextureCache.ts:89 (ensure)
- scenario: Register a decoded HTMLImageElement, then change its src to a missing image. After it errors, draw the handle as a shader uniform in a newly mounted renderer. An existing cache suppresses the invalid upload, but a fresh one passes the zero-sized broken image to createTexture. The new renderer should skip the unavailable texture and retry once the element decodes again.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/draw/customShader.ts, packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/patternBatch.ts
- size: design
- cause: failed-image guard only runs on cache hits
- confidence: sure

## Marker heads keep stale paint conversions after a draw kind is replaced
- where: packages/renderer/src/cache/markerCommandCache.ts:134 (cachedMarkerHeads)
- scenario: Register a custom paint kind with a bounds-to-local converter and use it as a registered marker's own fill. After the head has drawn, override the paint kind with a converter that maps the same paint differently. Drawing the same stroke again reuses entry.draws, including the old converter's output, even though an uncached marker resolves the paint through the replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached marker draws omit the paint registry version
- confidence: sure

## Gradient ramps lose narrow bands and blur hard stops
- where: packages/renderer/src/cache/GradientRampAtlas.ts:53 (buildGradientRamp)
- scenario: On a 2,000-pixel linear gradient, put a solid red band between hard stops at 0.500 and 0.501 on an otherwise black ramp. Neither of the two surrounding texels, at 127/255 and 128/255, lies inside the intended two-pixel band, so the rendered gradient is entirely black. A single hard stop between those texels instead becomes an approximately eight-pixel blend.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/batch.ts, packages/renderer/src/draw/flushBatch.ts
- size: design
- cause: uniform point sampling with linear filtering across discontinuities
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/createMippedTexture.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 5 findings, files read: 13 -->
