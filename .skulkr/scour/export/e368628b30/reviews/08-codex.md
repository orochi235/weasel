## Registered formats can require options the dispatcher cannot guarantee
- where: packages/export/src/exportFormats.ts:43 (registerExportFormat)
- scenario: Register an export format whose options extend ExportOptions with a required destination title and whose writer calls title.trim(). The registration type accepts it, and exportRegions(scene, [region], id) also typechecks. The writer receives an empty object and throws. The registry should reject that registration shape or guarantee the required options before calling the writer.
- evidence: read
- severity: medium
- fix: packages/export/src/exportTypes.ts
- size: design
- cause: required format options erased at registration without validation or defaults
- confidence: sure

## PNG can reject a complete strict export because of a superseded warm diagnostic
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: Start exporting a region that uses an unregistered marker while an image in the region is loading. After warmRender reports on its planned commands, register the marker before the final capture read, for example from a microtask already queued at warm completion. The final plan can draw the marker, but the earlier missing-marker diagnostic still reaches settle and prevents strict export.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/warmRender.ts
- size: design
- cause: warm-plan losses are merged with final-plan losses without reconciliation
- confidence: likely

## Rectangle fixture drops extrema when a group rotates the rectangle
- where: packages/export/src/placedRects.fixture.ts:16 (placedRects)
- scenario: Pass a square at the origin in a group rotated 45 degrees, a transform produced by ordinary rotated scene nodes. The two sampled corners have the same output x, so the reported box has effectively zero width. The other two corners establish the true horizontal extrema. Coordinate tests using this helper can assert incorrect bounds.
- evidence: read
- severity: low
- size: function
- cause: only one diagonal transformed
- confidence: sure

## An unrelated image request can stall an image-free PNG export
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: An open canvas starts loading a remote image whose server stalls. Export a region containing only vector shapes, even from a different scene in the same app. The warm call reaches settleImages, which waits for every pending entry in the shared renderer image cache. The PNG stays pending behind the remote request despite having no image dependencies.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/warmRender.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: warm-up waits on global image work instead of the planned region's image dependencies
- confidence: sure

## A rejected warm-up bypasses revision retry
- where: packages/export/src/captureExport.ts:62 (captureExport)
- scenario: A custom export format warms fonts for the current document. While a font request is pending, the user removes the only text using that face. The request then rejects. Capture propagates the error from the obsolete revision before checking the content version. It should retry using the edited document, where that font is no longer needed.
- evidence: read
- severity: medium
- size: function
- cause: revision check only runs after successful warm-up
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
<!-- done: 5 findings, files read: 12 -->
