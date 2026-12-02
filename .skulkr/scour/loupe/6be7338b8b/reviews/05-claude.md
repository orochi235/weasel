## holdPin over a hidden or covering lens never samples on a surface without subscribeFrame, so `color` stays the old aim's
- where: packages/loupe/src/model.ts:211 (holdPin / aimed)
- scenario: the surface has no `subscribeFrame`, the lens is hidden (or covers the restored pin), and `holdPin(c)` is called, for example when the pin is restored on reload. `aimed()` calls `sampleColor()`, which returns false, so `aimUnsampled` is set to true. That flag is only read in the `subscribeFrame` callback, which does not exist here. Once the lens is shown, nothing samples the pin, and `color` (and the last `onColorChange`) still reports the previous aim's color for a point the lens no longer looks at. It stays that way until the consumer happens to call `resample()`. The doc for `holdPin` promises it "samples its color … once the lens is shown and does not cover it". The fix: sample on the next entry point, such as `aimAt`/`setMode`, or the next time the lens is shown, or at least clear `color` to `null` while the aim is unsampled.
- evidence: read
- severity: medium
- fix: packages/loupe/src/model.ts
- size: function
- cause: deferred-sample flag only consumed by the frame subscription
- confidence: sure

## A canvas source stays unreadable for good once its canvas was tainted, even after the canvas is reset clean
- where: packages/loupe/src/canvasSource.ts:118 (createProbe), packages/loupe/src/canvasSource.ts:178 (capture)
- scenario: someone draws a cross-origin image without CORS on the canvas, and later resizes it (which resets its origin-clean flag) and draws same-origin content only. The source's 1×1 probe canvas and its capture snapshot were tainted by `drawImage` of the tainted frame, and both are reused, the probe for the source's whole life and the snapshot while its size holds. Taint never clears on a canvas that keeps its size, so `pixel()` answers `null` forever. It should read the now-clean pixels. The fix: drop the probe context (`ctx = undefined`) on a SecurityError so the next read makes a fresh one, and recreate the snapshot rather than reuse it.
- evidence: read
- severity: low
- fix: packages/loupe/src/canvasSource.ts
- size: function
- cause: reused scratch canvases inherit taint permanently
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

<!-- done: 2 findings, files read: 11 -->
