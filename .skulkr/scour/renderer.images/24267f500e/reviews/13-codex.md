## An export can stay blocked on a load the cache has already abandoned
- where: packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)
- scenario: Start loading an image with a worker-backed loader, begin a warm render that waits on it, then release the source or adopt a transferred bitmap under the same source. The cache reports the old load as no longer pending and ignores its result, but the warm render still waits on the old loader promise. It should resume when the cache abandons or replaces that load, even if the old request is still outstanding.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: waiters track the loader promise instead of the cache entry lifetime
- confidence: sure

## Delegating to the default loader loses an SVG's declared size
- where: packages/renderer/src/images/imageCache.ts:143 (loadInitial)
- scenario: Install an image loader for special sources and delegate all others to the saved imageLoader(), as its documentation suggests. A 6000×50 SVG produces a capped 4096×34 bitmap under the default texture limit. The wrapper path records 4096×34 as its natural size, so an image pattern without an explicit extent repeats at a different size than it does without the wrapper.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageLoader.ts, packages/renderer/src/images/vectorRaster.ts
- size: design
- cause: delegated loader results carry raster dimensions only
- confidence: sure

## One successful SVG resize re-enables a resize the loader cannot satisfy
- where: packages/renderer/src/images/vectorRaster.ts:80 (landVectorRaster)
- scenario: A custom SVG loader returns 400×200 initially, honors shrink requests, and answers a request for 800×400 with 400×200. Draw at 100×50 until the cache shrinks, then at 800×400. The short answer is recorded as a miss. Draw at 100×50 again after the floor expires and the successful shrink clears that miss. Subsequent alternations repeat a request already known to be unfulfillable. In particular, a loader that always returns its fixed large raster for growth and honors shrink can repeatedly discard and rebuild useful rasters across zoom cycles.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: one exact answer clears the history of unrelated sizes
- confidence: likely

## A worker SVG shrink can get stuck at the old large raster
- where: packages/renderer/src/images/vectorRaster.ts:133 (rasterTarget)
- scenario: The page and worker both hold a 1600×800 SVG raster, and a worker view zooms out until it requests 200×100. The page starts its shrink but immediately returns a copy of the old raster because it is already large enough. The worker records a miss for 200×100, and the page's eventual smaller raster has no path back to the worker. The worker keeps its large bitmap until another target lands or the caller explicitly retries.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerImages.ts
- size: design
- cause: the reply protocol treats a pending downsize as satisfied by the old raster
- confidence: sure

## Placed marker commands pass unresolved stroke width to custom marker geometry
- where: packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)
- scenario: Register a marker whose path uses the numeric stroke width from MarkerCtx, then call markerDrawCommands with a stroke width of { px: 8 } and its resolved width of 4 in the separate strokeWidth argument. Placement and sizing receive 4, but the path callback receives the original length object and arithmetic on it yields invalid coordinates. The unpainted markerHeads helper substitutes the supplied numeric width before calling the same geometry callback.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the geometry callback receives the raw stroke instead of the width-resolved stroke
- confidence: sure

## A collapsed mesh patch still takes up space in the bake
- where: packages/renderer/src/meshPaint/bake.ts:69 (meshBounds)
- scenario: Move a patch's mesh handles onto a diagonal line while another patch remains intact. The collapsed patch has a positive-width and positive-height bounding box and contributes to the union even though every triangle it produces has zero area. A distant collapsed patch can consume most of the bake's resolution and make the intact patch visibly blur or disappear. With only the collapsed diagonal patch, bakeMesh returns an empty bitmap despite promising null when no patch is drawable.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/surface.ts
- size: function
- cause: patch validation for bounds checks the control points but never checks whether the surface covers area
- confidence: sure

## Fractional bake sizes produce malformed pixel buffers
- where: packages/renderer/src/meshPaint/bake.ts:107 (bakeMesh)
- scenario: A caller baking to a CSS-measured square passes size 127.5 from a fractional layout measurement. The public bake returns 127.5 as its size and allocates arrays from 127.5 squared, but the rasterizer uses 127.5 as its row stride. Odd rows index the coverage arrays at fractional offsets and go missing. Quantize the size or reject it before allocating so the returned dimensions and buffers agree.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unchecked fractional texel count
- confidence: sure

## Image eviction can discard a replacement loaded by a texture subscriber
- where: packages/renderer/src/images/imageCache.ts:120 (enforceBudget)
- scenario: A budget pass snapshots two idle images A and B as eviction candidates. A is also a registered image pattern. Removing A synchronously notifies textureRegistry subscribers. A subscriber releases B and adopts a fresh bitmap for B's worker source. When the outer pass resumes and still needs to evict, it subtracts old B's bytes and forgets B by key, discarding the freshly adopted bitmap even though that entry was never an idle candidate.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the eviction pass uses stale candidates across synchronous registry notifications
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/vectorRaster.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 8 findings, files read: 11 -->
