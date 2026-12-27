## Drawing a simplified opaque tile at reduced canvas alpha loses overlap
- where: packages/renderer/src/patterns/tileGeometry.ts:140 (dots)
- scenario: Draw the exported geometry of a red dots tile with size 6 and radius 5 onto a shared canvas at globalAlpha 0.5. Near the middle of a tile edge both the center dot and its neighbor cover the sample, so the expected source-over alpha is 0.75. The opaque shortcut supplies a single rect, yielding 0.5. The same shortcut in diagonals affects wide hatches, and simplifying at geometry construction also loses overlaps for a caller using a non-default composite operation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: opacity shortcut assumes every consumer paints at full alpha with source-over
- confidence: sure

## A transient tile failure can leave an idle canvas blank indefinitely
- where: packages/renderer/src/patterns/resolveSpec.ts:140 (build)
- scenario: A static scene first paints a hatch while OffscreenCanvas exists but cannot supply a 2D context. The resolver gives the painter a handle and sets a retry deadline. Once the context is available, the deadline passing causes no retry or repaint. The retry hook runs from retainStampFor during a render, while the core canvas's late-content subscription receives no event from this failure. A scene that has finished painting and has no further edits stays blank until unrelated activity requests a frame.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts, packages/core/src/canvas/lateContent.ts
- size: design
- cause: retry deadline is polled only during drawing
- confidence: sure

## The staging property tests only constant vertex attributes
- where: packages/renderer/src/pbt.fixture.ts:40 (spread)
- scenario: batchStage.pbt.test.ts uses spread(-0.01, 0.01) for both slopes of each vertex attribute. On the fixed 1/64 grid that interval contains only zero, so all corners of each tested item carry identical attributes. A clipper that copies an endpoint's attributes instead of interpolating them passes the attribute check. The generator needs nonzero slopes in the requested range to exercise the interpolation.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchStage.pbt.test.ts
- size: line
- cause: the sampler grid is wider than the slope interval
- confidence: sure

## The placed-paint transform moves screen and bounds paint coordinates
- where: packages/renderer/src/placedPaintThrough.ts:24 (placedPaintThrough)
- scenario: A caller uses the exported helper to translate geometry 100 units to the right and passes through its screen-unit hatch with the default origin. The helper inserts an origin at x=100, shifting the hatch relative to the screen. It also adds a translation to the fractions of a bounds-unit linear gradient. The helper documents moving world and local paints and returning other paints as they are, but its dispatch never checks those units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform dispatch checks paint kind without checking units
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 4 findings, files read: 10 -->
