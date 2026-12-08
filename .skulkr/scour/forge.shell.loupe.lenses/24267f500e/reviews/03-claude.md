## A Pixels lens whose side changes while a capture of the same payload is in flight never asks for its new side's capture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:121 (attachPixelsLens, run)
- scenario: a lens with no comparison has a capture in flight; the user sets a comparison that leaves the payload unchanged (Opposite mode on a story whose mode has no opposite, or a custom DPR equal to the screen's). `update` → `measure`: the new side has no shot, but `wanted.key === key && pending !== null`, so nothing is scheduled. The capture lands and `run` keeps it under the side it captured at start (the old one), then calls `measure()` while `pending` is still `token` (the `finally` has not run), so the early return fires again. The lens then shows nothing new until some unrelated event happens to remeasure it. It should take a capture for the new side, or keep the result under the side the lens now shows.
- evidence: read
- severity: low
- size: function
- cause: `measure()` runs before `pending` is cleared; the side is fixed at the start of the run
- confidence: likely

## A capture still in flight overwrites the side's fresh shot after the reticle moves back, forcing a recapture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:155 (attachPixelsLens, measure, fresh branch)
- scenario: the reticle rests on trial B (side shot is B, fresh), moves to trial A (a capture of A starts after `LENS_REST_MS`), then moves back to B while A is in flight. The fresh branch paints B and calls `cancel()`, but leaves `pending` alone. When A lands, `pending === token` still holds, so `shared.keep(side, A)` replaces the fresh B shot and closes its bitmap. The next measure (a scroll, a resize, `remeasure`, or Difference's `capture`) finds B stale and takes B again. The fresh branch should invalidate the in-flight run (`pending = null`) so its result is dropped.
- evidence: read
- severity: low
- size: line
- cause: the fresh branch does not invalidate the pending capture
- confidence: likely

## describeComparison names an object or array arg "[object Object]"
- where: packages/forge/src/shell/loupe/conditions.ts:104 (describeComparison)
- scenario: a custom comparison with `args: { point: { x: 1, y: 2 } }` or `args: { items: [1, 2] }` is labeled "Arg point = [object Object]" or "Arg items = 1,2", where it should show the value, for example as JSON. Config values are often objects and arrays.
- evidence: read
- severity: low
- size: line
- cause: `String(value)` on non-primitive values
- confidence: sure

## Files read
packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 3 findings, files read: 8 -->
