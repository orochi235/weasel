## Replacing an in-flight image leaves existing render waits tied to the discarded request
- where: packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)
- scenario: A render worker requests a foreign bitmap name through its loader and a render waits on that source. The page delivers the bitmap through adoptBitmapSrc while the loader is still waiting on its own delivery. The bitmap is ready and imagePending is false, but the render still waits on the obsolete request. Releasing a source during a wait has the same problem.
- evidence: read
- severity: medium
- size: design
- cause: settlement tracks the loader promise instead of the lifetime of the cache entry
- confidence: sure

## A loader can observe a pending image that the settlement API skips
- where: packages/renderer/src/images/imageCache.ts:157 (startLoad)
- scenario: A custom loader synchronously starts an auxiliary export that uses the same image while assembling the promise for its load. The export's image read sees the loading entry and imagePending is true, but imageLoadsSettled for that source resolves to zero. The export can finish with a placeholder.
- evidence: read
- severity: low
- size: function
- cause: the loader starts before the entry receives its settlement promise
- confidence: sure

## A host name ending in .svg triggers vector rerasterization of a raster image
- where: packages/renderer/src/images/imageLoader.ts:21 (isVectorImageSrc)
- scenario: Load a PNG served at a host-only URL such as https://images.svg?asset=photo.png. The classifier treats the host suffix as a path extension. A window repeatedly rescales the PNG through the SVG path and a worker rejects the image as requiring a window.
- evidence: read
- severity: low
- size: function
- cause: extension test runs on the whole URL prefix
- confidence: sure

## Marker callbacks receive the original width even when a resolved width was supplied
- where: packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)
- scenario: Register a custom head whose path reads the documented resolved stroke.width to size its stem. Call markerDrawCommands with a stroke whose width is omitted and an effective strokeWidth of 1. The callback sees undefined, although placement sizes the marker with 1. markerHeads supplies 1 to the same callback.
- evidence: read
- severity: medium
- size: function
- cause: placement and shape construction use different representations of the stroke width
- confidence: sure

## Explicit-size markers survive a zero-width stroke in standalone marker commands
- where: packages/renderer/src/markerCommands.ts:106 (placedMarkerCommands)
- scenario: Set a line's width to zero and retain its explicitly sized arrowhead. Calling the public markerDrawCommands helper with that width still emits a filled arrow because markerPlacements computes the explicit marker size. The normal renderer suppresses the whole stroke, including markers, at zero width.
- evidence: read
- severity: low
- size: line
- cause: missing zero-width guard at the public command entry point
- confidence: sure

## A two-texel bake of the built-in seeded mesh can be entirely transparent
- where: packages/renderer/src/meshPaint/bake.ts:112 (bakeMesh)
- scenario: Bake seedMeshPatch('#f00').patches at size 2 for a low-resolution preview. The seeded surface bows outward from its four corners. Mapping the box to texel centers puts all four sample positions at the corners of the enclosing box, outside the curved surface. The result has no painted pixel despite the patch covering most of the box.
- evidence: read
- severity: low
- size: function
- cause: center-only sampling at the corners of the enclosing box for a two-texel bake
- confidence: sure

## An SVG raster can be evicted between its replacement and the next frame
- where: packages/renderer/src/images/imageCache.ts:110 (enforceBudget)
- scenario: A live canvas draws an SVG and requests a sharper raster. The sharpened raster lands and schedules a redraw. A different bitmap lands before the frame and takes the cache over budget. The SVG entry now points at a new bitmap that has never been drawn and its read timestamp was consumed by the preceding budget pass. Eviction drops it even though the SVG is still drawn in the latest frame. The redraw can show a loading placeholder and start decoding again.
- evidence: read
- severity: medium
- size: design
- cause: latest-frame protection follows bitmap identity across a source-level replacement
- confidence: sure

## A static thumbnail can keep the formerly full-size SVG raster pinned indefinitely
- where: packages/renderer/src/images/vectorRaster.ts:108 (floorIdle)
- scenario: An SVG shrinks for a thumbnail. A second canvas opens it at full size, growing it and establishing a floor, then closes. The original thumbnail canvas stays static while another canvas keeps drawing the SVG at thumbnail size. The static canvas's frame count never moves, so the minimum frame count used by floorIdle never reaches the expiry threshold even though no draw still needs the larger raster.
- evidence: read
- severity: medium
- size: design
- cause: floor expiry counts frames of all consumers of the bitmap regardless of requested size
- confidence: likely

## Budget eviction can discard an image adopted during a texture change callback
- where: packages/renderer/src/images/imageCache.ts:112 (enforceBudget)
- scenario: A landing makes the cache exceed its budget, with old image patterns A and B as eviction candidates. A's texture is unregistered first. A textureRegistry subscriber responds to that event by adopting a new bitmap for B's foreign bitmap name. The nested budget pass protects its own newly landed B, but the outer pass resumes with the old B in its candidate list and calls forget(B), discarding the replacement as well.
- evidence: read
- severity: low
- size: function
- cause: eviction reuses a snapshot across synchronous registry notifications
- confidence: sure

## Marker benchmark cases leave their renderer resources live across measurements
- where: packages/renderer/src/markerStrokes.bench.ts:53 (benchmark case loop)
- scenario: Run the documented benchmark over both stroke counts with every marker case enabled. Each case creates a renderer and recorder, but the loop never calls dispose. Renderer image caches are registered through WeakRef and survive the synchronous job that creates and measures every case. Later measurements run with earlier cases' resources still live, adding memory pressure that depends on case order.
- evidence: read
- severity: low
- size: function
- cause: benchmark renderer lifetime extends beyond its case
- confidence: likely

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

<!-- done: 10 findings, files read: 11 -->
