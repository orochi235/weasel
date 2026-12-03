# Findings: loupe

## `holdPin` on a blind point never samples the pin on a surface without `subscribeFrame`, so `color` keeps the old aim's color
- where: packages/loupe/src/model.ts:224 (holdPin / aimed)
- scenario: surface implements no `subscribeFrame`. Aim follows to A, `color` = A's color. A gesture is canceled while the lens covers the pin point (or the lens is hidden), and the consumer puts the pin back with `holdPin(c)`. `aimed()` calls `sampleColor()`, which refuses because the point is blind, and sets `aimUnsampled = true`. Only the frame subscription reads `aimUnsampled`, and this surface has none. When the lens is shown again or moves off the pin, nothing samples it: `model.color` keeps A's color while `model.aim` is the pin, until the consumer happens to call `resample()`. The `holdPin` doc promises it "samples its color only once the lens is shown and does not cover it". On a surface with `subscribeFrame`, the next landed frame does this.
- evidence: read
- severity: medium
- fix: packages/loupe/src/model.ts
- size: function
- cause: deferred sample is driven only by the frame subscription
- confidence: likely

## A zero-size `box` reads the canvas at scale 1 instead of reading nothing
- where: packages/loupe/src/sampler.ts:136 (canvasPixelSource); packages/loupe/src/canvasSource.ts:270 (sourceRegion)
- scenario: a canvas layer in a stack is hidden with `display: none`, or is collapsed to 0×0, so its measured box is `{x, y, width: 0, height: 0}`, not `null`. `canvasPixelSource` falls back to `kx = ky = 1` and returns `source.pixel({ x: p.x - b.x, y: p.y - b.y })`. Every host point within the canvas's backing size to the right of and below `b` reads one of the invisible canvas's pixels. In the sampler that pixel is composited over the layers that actually show, and when it is opaque it hides them, so the eyedropper reports a color nobody sees. `sourceRegion` makes the same 1:1 fallback, so a pixel lens magnifies the hidden canvas. A box with no area covers no surface point, so both should answer nothing (`null`, or an empty region).
- evidence: read
- severity: medium
- fix: packages/loupe/src/sampler.ts, packages/loupe/src/canvasSource.ts
- size: line
- cause: degenerate box treated as unit scale
- confidence: likely

## A captured source on a 0×0 canvas warns that nothing calls `capture()` even though something does
- where: packages/loupe/src/canvasSource.ts:178 (capture), :206 (frame)
- scenario: a WebGL canvas without `preserveDrawingBuffer` draws on demand, and its owner calls `capture()` after each draw. The canvas is collapsed to width 0 while a lens holds the source. `capture()` sees the zero size, clears `current` and resets `missedSince`, then returns. The lens keeps reading `frame()`, which restarts `missedSince` and, 2 s later, warns "nothing has called capture() on its source", which misdirects the developer. A zero-size canvas has no frame to show, and the source should not report it as a missing capture.
- evidence: read
- severity: low
- fix: packages/loupe/src/canvasSource.ts
- size: line
- cause: empty-canvas capture is not distinguished from no capture
- confidence: likely

## Files read
packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 3 findings, files read: 11 -->
