## A pin put back with `holdPin` over a hidden or covering lens never gets its color on a surface without `subscribeFrame`
- where: packages/loupe/src/model.ts:225 (createLoupeModel → holdPin / aimed)
- scenario: surface implements no `subscribeFrame` (a `sample` that answers at once, the common case). The lens is hidden (or covers the pin's point) when a canceled gesture calls `holdPin(c)`. `aimed()` runs `sampleColor()`, which returns false because the aim is blind, so `aimUnsampled = true`. The only reader of `aimUnsampled` is the frame subscription, which does not exist, so when the lens is shown again `color` stays the previous aim's color until the caller happens to call `resample()`. The ruling (docs/unruled.md, round eighty) and the `holdPin` doc say it "samples its color only once the lens is shown and does not cover it"; on this path it never does, and `onColorChange` reports a stale color for the pinned point.
- evidence: read
- severity: medium
- fix: packages/loupe/src/model.ts
- size: function
- cause: deferred sample only drained by the frame subscription
- confidence: sure

## `sourceAt` skips the `dead()` check every other entry point makes
- where: packages/loupe/src/model.ts:250 (createLoupeModel → sourceAt)
- scenario: the painter takes the lens away (`surface.gone()` now true) without calling `dispose`. An eyedropper over the same surface keeps calling `loupe.sourceAt(p)` from `hover`/`pick`. `sourceAt` tests only `disposed`, so the model never tears down (no `onDispose`, frame subscription kept) and, if the gone lens still answers `covers(p)`/`lens()`, the eyedropper samples through a lens nobody can see. Every other method (`aimAt`, `pick`, `setFactor`, …) calls `dead()` first, per the comment "Every entry point follows it down".
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: line
- cause: missing `dead()` call
- confidence: sure

## `LoupeAim.now()` hands out the surface's own `pointFor` result uncopied while pinned
- where: packages/loupe/src/aim.ts:35 (createLoupeAim → now)
- scenario: a surface whose `pointFor` returns a cached/reused point object. `model.aim` (pinned) returns that object itself; a caller that mutates the point it got (or the surface reusing its scratch object on the next call) changes what a previously returned `aim` reads. Every other branch (`copy(pinned)`, `copy(followed)`, `pinned` getter) returns a fresh copy, so the copy contract holds on all paths but this one.
- evidence: read
- severity: low
- fix: packages/loupe/src/aim.ts
- size: line
- cause: missing copy on one branch
- confidence: sure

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
