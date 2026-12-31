## A synchronous image-ready redraw can reuse a retained surface with the old pattern
- where: packages/renderer/src/patterns/resolveImage.ts:41 (sync)
- scenario: A demand-driven renderer subscribes to subscribeImageReady with a synchronous render callback before its first frame. That frame retains a group with an image pattern whose URL is still loading. sync registers the texture-update listener during that draw, after the caller's listener. When decoding completes, the caller redraws first and composites the still-valid retained surface, which contains no pattern. The internal listener then registers the bitmap and changes the registry version, too late for that redraw, and emits no further image-ready event. The frame requested by image readiness should show the decoded pattern.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageReady.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: texture publication runs as an ordinary image-ready listener
- confidence: sure

## The pattern retry pass resurrects entries that a nested retry already settled
- where: packages/renderer/src/patterns/resolveSpec.ts:135 (retryFailedTiles)
- scenario: Two refused tiles become due before the next frame. A texture-registry subscriber renders a frame when the first tile registers. The nested frame retries the second tile successfully. In the outer pass, the copied second id is still present, and failedHere returns false because the nested retry deleted its failure. revive republishes the second tile and signals another registry change even though the tile and its pixels are already current. A completed retry should run and notify once.
- evidence: read
- severity: low
- size: line
- cause: copied failure ids are treated as pending after reentrant callbacks
- confidence: sure

## A fixed range makes spread throw while building the arbitrary
- where: packages/renderer/src/pbt.fixture.ts:42 (spread)
- scenario: A property test fixes one parameter by using equal bounds, such as spread(1, 1). The documented interval [1, 1] contains the value 1, but its zero width makes the grid Infinity. The helper passes Infinity as both bounds to fc.integer, which rejects them, so the property never runs. The arbitrary should generate the fixed value.
- evidence: read
- severity: low
- size: line
- cause: logarithmic grid calculation assumes a positive interval width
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

<!-- done: 3 findings, files read: 10 -->
