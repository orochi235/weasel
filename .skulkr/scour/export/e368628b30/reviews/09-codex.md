## The registry accepts formats whose required options it can omit
- where: packages/export/src/exportTypes.ts:74 (ExportFormat.export)
- scenario: A custom format declares a required title string and uses opts.title.trim() when it writes the file. registerExportFormat accepts it, but exportRegions(scene, [region], id) also typechecks and hands that format an empty object. The call throws instead of the format supplying its default or the registration being rejected by the type system.
- evidence: read
- severity: medium
- fix: packages/export/src/exportFormats.ts
- size: design
- cause: the registry erases the option type without enforcing the optional-option contract
- confidence: sure

## PNG can reject a complete strict export on a warning from its preliminary plan
- where: packages/export/src/regionPng.ts:25 (capturePngRegion)
- scenario: Start a strict PNG export containing text and a slow picture. The initial font load fails and warmRender queues a diagnostic while the picture is still loading. The host replaces the failed font registration with a loaded face before the picture finishes, without editing the scene. The final plan can draw that face, yet captureExport forwards the obsolete diagnostic and strict mode rejects. The capture contract uses the registrations in effect at the final read.
- evidence: read
- severity: low
- fix: packages/export/src/captureExport.ts, packages/core/src/canvas/warmRender.ts
- size: design
- cause: warm-plan losses are accumulated without checking whether the final plan still has them
- confidence: likely

## The rectangle fixture returns incorrect bounds for rotated paths
- where: packages/export/src/placedRects.fixture.ts:16 (placedRects)
- scenario: A 10 by 10 rect under a 45-degree group rotation has its chosen diagonal on one vertical line. The fixture returns effectively zero width even though the rendered box spans about 14.14 pixels horizontally. A region-coordinate test using the helper on rotated geometry can assert the wrong bounds.
- evidence: read
- severity: low
- size: line
- cause: only two opposite corners are transformed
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

<!-- done: 3 findings, files read: 12 -->
