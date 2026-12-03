## holdPin while the lens is hidden or covering the pin leaves `color` on the old aim's color, and without `subscribeFrame` nothing ever samples the new pin
- where: packages/loupe/src/model.ts:205 (holdPin, via aimed at :175)
- scenario: a surface with no `subscribeFrame`; the lens is hidden (or covers where the pin stands) when the consumer calls `holdPin(c)` to restore a saved pin. `aimed()` calls `sampleColor()`, which returns false because `blind(...)`, so `aimUnsampled = true` and `color` keeps the previous aim's hex. Nothing reads `aimUnsampled` except the frame subscription, which this surface does not have, so when the lens is shown again `color` still reports the old point until the consumer happens to call `resample()`. The `holdPin` doc promises it "samples its color only once the lens is shown and does not cover it"; it should either sample when the lens becomes visible or clear `color` to `null` until it can.
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: function
- cause: pending-sample flag only drained by the frame subscription
- confidence: likely

## `sourceAt` keeps mapping through a lens the surface reports gone, unlike every other entry point
- where: packages/loupe/src/model.ts:226 (sourceAt)
- scenario: the painter takes the lens away (`surface.gone()` true) without calling `dispose`, but `covers(p)`/`lens()` still answer from its last rect. An eyedropper hovering over where the lens was calls `loupe.sourceAt(p)`; it checks only `disposed` and `hidden()`, never `dead()`, so it returns the magnified source point (or `null`) instead of `p`, and the eyedropper samples the wrong pixel and never tears the model down. Every other public method goes through `dead()`.
- evidence: read
- severity: low
- size: line
- cause: missing `dead()` check
- confidence: likely

## `pick(p)` maps a point through the lens while it is hidden, where `sourceAt` treats a hidden lens as absent
- where: packages/loupe/src/model.ts:215 (pick) / :226 (sourceAt)
- scenario: the lens is hidden (`surface.hidden()` true) but `lens()` still answers its rect. `sourceAt(p)` returns `p` (the lens is not there), while `pick(p)` calls `throughLens` and samples the point the invisible lens would magnify, then reports it to `onPick`. The same question ("what does the surface present at p") is answered two ways depending on which method is asked.
- evidence: read
- severity: low
- size: line
- cause: hidden check present in sourceAt, absent in pick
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
