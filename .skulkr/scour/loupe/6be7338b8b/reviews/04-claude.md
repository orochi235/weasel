# Findings: loupe

## `holdPin` onto a point the lens hides leaves `color` reporting the previous aim's color
- where: packages/loupe/src/model.ts:253 (createLoupeModel → holdPin, via aimed/sampleColor)
- scenario: a stationary lens shows, with `color` `#ff0000` sampled at the current aim. The consumer calls `holdPin(c)` and `c` now stands under the lens, or the lens is hidden. `aim.hold(c)` moves the aim. `aimed()` calls `sampleColor()`, which returns `false` without touching `color`, so `model.aim` is the new point while `model.color` stays the old point's `#ff0000`, and `onColorChange` never fires. On a surface without `subscribeFrame`, the `aimUnsampled` flag is never read again. The color updates only if the consumer happens to call `resample()` after the lens is shown or moved, although the doc says it "samples its color only once the lens is shown and does not cover it". The color should become `null` (unknown) until the aim can be sampled, or the model should re-sample when the lens shows or moves.
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: function
- cause: blind aim keeps stale color; deferred sample is only retried on frames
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

<!-- done: 1 findings, files read: 11 -->
