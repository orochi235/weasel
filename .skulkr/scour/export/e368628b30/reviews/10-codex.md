## Registered formats can require options that dispatch never supplies
- where: packages/export/src/exportFormats.ts:38 (registerExportFormat)
- scenario: A custom format registers with an options type extending ExportOptions with a required `profile: string`, and its writer uses `opts.profile.trim()`. The registration and an `exportRegions(scene, [region], id)` call both typecheck, but the writer receives an empty options object and throws. Registration should enforce the optional-options contract documented on ExportFormat.
- evidence: read
- severity: medium
- fix: packages/export/src/exportTypes.ts
- size: design
- cause: required option fields erased at registration
- confidence: sure

## An unrelated image load can stall a PNG export
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: A second canvas is loading a slow image while the user exports a region containing only solid rectangles. PNG warming calls warmRender, whose settleImages uses imageLoadsSettled to wait for all pending loads in the shared image cache. The export remains pending until the other canvas's image settles, even though the PNG has nothing to load.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/warmRender.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: global image wait during region-scoped warming
- confidence: sure

## Strict PNG export can reject a shader the final plan can draw
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: Start a strict export containing a program with no registered GLSL source. While warming is in flight, load the plugin that registers its GLSL source, after the warm pass has reported the missing shader and before the final read. The final check sees the GLSL source, but the buffered warm diagnostic still causes ExportIncompleteError. The final plan can draw the shader and should pass. The same stale warning reaches best-effort callers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/warmRender.ts
- size: function
- cause: provisional command losses retained alongside final command losses
- confidence: sure

## A PNG can silently omit an image first requested by the final plan
- where: packages/export/src/regionPng.ts:28 (capturePngRegion)
- scenario: Export while a picture is loading, then let a lazy plugin register a painter that draws a second, uncached image before the last plan is built. The new painter's first request starts loading during read, so the plan captures a placeholder. reportCommandLosses only reports images in error, and strict export can write the placeholder without a diagnostic even though the registered painter requires the second image.
- evidence: read
- severity: medium
- fix: packages/export/src/captureExport.ts, packages/core/src/canvas/renderDiagnostics.ts
- size: design
- cause: final plan can introduce resources after the only load barrier
- confidence: likely

## Direct PNG export rereads mutable scale after warming at the original scale
- where: packages/export/src/regionPng.ts:53 (exportRegionPng)
- scenario: Pass a reusable options object with scale 1, then change its scale to 2 for the next export while the first waits for a picture. The first export reads scale 2 when building its final plan. A vector picture can also need a new raster at the new size. The registry's PNG entry snapshots the option instead, so the same sequence through exportRegions keeps the first export at scale 1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mutable options reused across an asynchronous boundary
- confidence: sure

## Capture accepts an asynchronous read that escapes the checked revision
- where: packages/export/src/captureExport.ts:24 (ExportCaptureSteps.read)
- scenario: A custom format implements read as an async callback and awaits encoder initialization before reading scene nodes. Type inference accepts Promise as T, so captureExport forwards diagnostics and releases control before the read finishes. A page move during encoder initialization can leave the old page bounds paired with new content, and any diagnostic reported after the await is never forwarded. The declared callback type should enforce the documented synchronous read.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unconstrained generic read result accepts promises
- confidence: sure

## The rectangle fixture underestimates rotated bounds
- where: packages/export/src/placedRects.fixture.ts:16 (placedRects)
- scenario: Inspect a 10 by 10 rect inside a group rotated 45 degrees, as a transformed scene rect can appear in render commands. The two opposite corners used by the fixture have the same x coordinate, so it reports essentially zero width. The other two corners give the actual horizontal extent of about 14.14 pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only two corners transformed when computing an axis-aligned box
- confidence: sure

## Selection crop clips pixel-width strokes on compressed poses
- where: packages/export/src/selectionRegion.ts:32 (selectionRegion)
- scenario: Export a selected rect with pose transform `[0.5, 0, 0, 1]` and a centered `{ px: 10 }` stroke at PNG scale 1. Bounds receive a scalar scale, so inkCtx supplies no screen map. The box gains five pose units on each side before the pose halves the horizontal outset to 2.5 world units. Rasterization holds the stroke at ten output pixels, so the crop should extend five world units to each side at scale 1. Passing an explicit scalar scale of 1 still clips the stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scalar scale drops the pose-to-screen map for stroke measurement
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

<!-- done: 8 findings, files read: 12 -->
