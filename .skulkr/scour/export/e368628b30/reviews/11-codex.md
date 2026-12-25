## Registered format types allow options the dispatcher never supplies
- where: packages/export/src/exportFormats.ts:38 (registerExportFormat)
- scenario: A plugin registers an `ExportFormat<ExportOptions & { title: string }>` whose writer uses `opts.title.trim()`. Registration typechecks, and so does calling `exportRegions(scene, [region], plugin.id)`. The writer receives an empty options object and throws. Registration should enforce that plugin-specific options can be omitted, as the export format contract requires.
- evidence: read
- severity: medium
- fix: packages/export/src/exportTypes.ts
- size: design
- cause: registration erases required option fields
- confidence: sure

## Strict PNG can reject on a loss from the discarded warm-up plan
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: Start a strict PNG export whose current node painter emits a shader without GLSL and whose image is still loading. While warming is waiting, replace the node painter with one that emits a solid fill. The warm-up plan still reports the shader loss. The final plan uses the new painter and has no shader, but `settle` rejects on the earlier report. The export should reflect what its final plan draws.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/warmRender.ts
- size: design
- cause: warm-up and final-plan diagnostics are merged unconditionally
- confidence: sure

## Rotated rectangles have incorrect bounds in the export placement fixture
- where: packages/export/src/placedRects.fixture.ts:17 (placedRects)
- scenario: Pass a 10 by 10 rect at the origin inside a group rotated 45 degrees, as a coordinate test can when checking rotated scene content. The two transformed corners used by the helper both lie at x ≈ 0, so it reports almost zero width. The full box spans from about −7.07 to +7.07 on x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only one diagonal contributes to the transformed bounds
- confidence: sure

## A failed warm-up from a superseded revision aborts capture
- where: packages/export/src/captureExport.ts:62 (captureExport)
- scenario: A custom format uses the documented `captureExport` warm/read pipeline and awaits a resource for an image in its warm step. Delete the image while its load is pending, then let the load reject. Capture propagates the failed load before checking the revision, even though the current document no longer needs the image. The documented revision restart should retry with the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the revision check only runs after successful warming
- confidence: sure

## PNG can render newly required pictures without warming them
- where: packages/export/src/regionPng.ts:28 (capturePngRegion)
- scenario: While a PNG is warming a slow picture, register a replacement node painter that reads a different, uncached picture. The final planning pass starts the new picture's load and immediately returns a placeholder plan. `reportCommandLosses` only reports image status `error`, so even strict PNG can write that placeholder while the picture is pending. The pictures the final plan needs should settle before the export proceeds.
- evidence: read
- severity: medium
- fix: packages/export/src/captureExport.ts
- size: design
- cause: only document edits invalidate warm-up
- confidence: sure

## Named PNG options cannot be passed directly to the registered PNG format
- where: packages/export/src/exportFormats.ts:66 (exportRegions)
- scenario: A caller declares `const opts: PngExportOptions = { scale: 2 }` using the package's public interface and passes it to `exportRegions(scene, [region], 'png', opts)`. TypeScript rejects the interface because it lacks the string index signature required by `Readonly<Record<string, unknown>>`. The same object literal works inline, and the built-in explicitly reads that option.
- evidence: read
- severity: medium
- fix: packages/export/src/exportPages.ts
- size: design
- cause: the arbitrary-options boundary requires a string index signature
- confidence: sure

## Selection export accepts content fully outside a curved clip
- where: packages/export/src/selectionRegion.ts:34 (selectionRegion)
- scenario: Put a small rect in the corner of a group clipped to a circle, wholly outside the circle but inside its rectangular bounds, then export the child selection. The bounds helper clips against the circle's enclosing box, so the source accepts the child and exports a blank region. The selection source promises to fail when the selection draws nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/contentBounds.ts, packages/core/src/canvas/contentLevels.ts
- size: design
- cause: the selection treats the clip's bounding box as its visible area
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
