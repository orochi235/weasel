## A registered format can require an option the dispatcher omits
- where: packages/export/src/exportFormats.ts:38 (registerExportFormat)
- scenario: Register a format typed as ExportFormat<ExportOptions & { title: string }> that calls opts.title.trim() to build its document title. Registration and exportRegions(scene, [region], id) both typecheck. The latter dispatches with {}, so a call accepted by both APIs rejects when the format reads its required title. The registration type should enforce the documented optional-option contract.
- evidence: read
- severity: medium
- fix: packages/export/src/exportTypes.ts
- size: design
- cause: option subtype erased without enforcing optional fields
- confidence: sure

## A failed warm from a superseded revision aborts capture
- where: packages/export/src/captureExport.ts:62 (captureExport)
- scenario: A custom format's warm step awaits the selected page's image decode. While it waits, the user replaces the image with a valid one, then the old decode rejects. The rejection leaves capture before its version check, although a new attempt would warm and export the replacement. A superseded attempt should be retried and a failure from the current revision should propagate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: revision checked only on warm fulfillment
- confidence: sure

## Capturing a DOMRect drops all four region coordinates
- where: packages/export/src/captureExport.ts:34 (exportRegionsOf)
- scenario: Feed an SVG element's getBBox() directly to exportRegionPng for a scene using the same world coordinates. The browser's DOMRect satisfies ExportRegion, but its coordinate properties are prototype accessors. Spreading the rect yields an object without x, y, width or height, so PNG planning rejects an otherwise valid region. Capture should copy the declared fields by value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spread copies only own enumerable properties
- confidence: sure

## The rectangle fixture underestimates rotated or sheared output bounds
- where: packages/export/src/placedRects.fixture.ts:16 (placedRects)
- scenario: Ask the coordinate fixture to measure a 10 by 10 rect under a 45-degree group rotation. The two corners it transforms have the same output x, so it measures effectively zero width. The other diagonal supplies the true left and right extrema, roughly 14.14 pixels apart.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only one diagonal measured
- confidence: sure

## Flipped downscaled selection exports crop screen-pixel strokes
- where: packages/export/src/selectionRegion.ts:33 (selectionRegion)
- scenario: Measure a selected rect with a centered 10-pixel stroke at scale -0.5, then export its PNG at that scale. The raster path supports flipped axes and renders at half density. The scalar bounds path sends a negative scale to strokeOutset, which substitutes 1 and adds 5 world units per edge where it needs 10. The bitmap cuts into the stroke on each side.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed raster scale passed as scalar measurement density
- confidence: sure

## A PNG export waits on image loads outside its region
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: Start loading a large remote picture in one canvas and export a text-free, image-free page in another. The PNG warm step delegates to warmRender, whose image wait uses imageLoadsSettled over the entire renderer cache, even when no image was requested for the plan. A stalled picture holds up the unrelated export, which already has everything it needs.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/warmRender.ts, packages/renderer/src/images/imageCache.ts
- size: function
- cause: global image-load barrier for a region-scoped export
- confidence: sure

## Parallel PNG encodes retain WebGL contexts after pixel readback
- where: packages/export/src/regionPng.ts:56 (exportRegionPng)
- scenario: Export a document's pages to separate PNGs concurrently. Each completed readback leaves its transient WebGL context live while the asynchronous 2D encoder runs. A batch can exhaust the browser's live-context budget and evict the editor's context. The encoder consumes only the CPU raster, so the raster session and bitmap hold can end before encoding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup scope includes asynchronous PNG encoding
- confidence: sure

## Files read

packages/export/src/captureExport.ts
packages/export/src/exportDiagnostics.ts
packages/export/src/exportFormats.ts
packages/export/src/exportPages.ts
packages/export/src/exportTypes.ts
packages/export/src/index.ts
packages/export/src/placedRects.fixture.ts
packages/export/src/regionPng.ts
packages/export/src/regionRenderArgs.ts
packages/export/src/selectionRegion.ts
packages/export/src/testing/parallaxScene.ts
packages/export/src/testing/plainScene.ts

<!-- done: 7 findings, files read: 12 -->
