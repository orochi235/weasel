# Findings: animator.timeline

## A nested timeline's events fire and book outside its `window`, where its sampled tracks are let go
- where: packages/animator/src/timeline/fireEvents.ts:88 (createEventFirer, nested-timeline branches)
- scenario: a `TimelineTrack` with `window: [100, 200]` holding an event track with an event at local t = 10 and `at: 0`. Playing from 0, the event fires at root t = 10, outside the window. `trackHolds.visit` skips the nested timeline's tracks outside `[in, out)` ("outside it no track of it is sampled, and its targets are let go"; `shown` hides it), and `nestedClock.timelineEnd` reads `window[1]` as its end. But `fireEvents` and `booking.visitPlacements` never read `window`, so a layer that "does not exist then" still fires its events (sounds, callbacks) and books them ahead. Expected: events fire and book only where the window holds, as Lottie in/out points work.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/booking.ts, packages/animator/src/timeline/types.ts
- size: function
- cause: window checked on the sampling path only
- confidence: likely

## Sampling exactly at a key time returns the key's own array or object, so a caller mutating its sample edits the key
- where: packages/animator/src/timeline/sampleTrack.ts:141 (sampleTrack, `exact` hit)
- scenario: an `onTick`-only track with number-array keys `[{t:0,value:[0,0]},{t:100,value:[10,10]}]`. Between keys the patch returns a fresh array from `axes.from`, but at t = 0 or t = 100 (where a seek or the end lands, and at every clamp to `duration`) `b.exact.get(t)` returns `keys[i].value` itself. An `onTick` that writes into its argument (e.g. normalizing in place) silently rewrites the keyframe, and every later sample interpolates toward the corrupted value. The `fresh` map exists to prevent exactly this ("so a caller changing its sample leaves the key alone") but is built only for target tracks and for interior keys of interpolate tracks; the axes path and interpolate tracks' end keys hand out the stored value. Same with `b.first`/`b.last` on the no-patch path.
- evidence: read
- severity: low
- size: function
- cause: freshness applied to some sampling paths only
- confidence: likely

## `toClip` writes a remap curve with non-finite points as `null`, which `bindClip` then refuses
- where: packages/animator/src/timeline/clip.ts:286 (retimingToClip → remapCopy)
- scenario: a nested track with `remap: { curve: { bezier: [0.4, NaN, 0.2, 1] } }` (or any curve object holding a non-finite number). `remapCopy` round-trips `curve` through `JSON.stringify`, which writes `NaN` as `null`, without a `finiteOr` check; `retimingToClip` validates `window` and `length` but not the curve. `toClip` succeeds, and `bindClip` on its output throws in `clipShape.retiming`. `toClip` promises to throw, naming the track, on "a value JSON would not read back", as `easingOf` does for key bezier points.
- evidence: read
- severity: low
- size: line
- cause: curve points not checked finite
- confidence: likely

## `bindClip` accepts a clip `loop` that `animator.timeline` refuses
- where: packages/animator/src/timeline/clipShape.ts:126 (checkClip)
- scenario: a clip file with `"loop": 2.5` (or `-1`) passes `checkClip` (only `typeof loop === 'number'`), `bindClip` returns it, and the error surfaces later as a `RangeError` from `playhead.lapsOf` when the bound clip reaches `animator.timeline`, without naming the clip field. `bindClip` documents refusing a clip "with a field of the wrong type, naming it"; the root loop's real contract is a whole number of passes, and the check answers that question differently from the playhead.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clipShape.ts, packages/animator/src/timeline/playhead.ts
- size: line
- cause: root loop validated by type, not by the playhead's rule
- confidence: sure

## Files read
packages/animator/src/timeline/booking.ts
packages/animator/src/timeline/clip.ts
packages/animator/src/timeline/clipShape.ts
packages/animator/src/timeline/clockEstimate.ts
packages/animator/src/timeline/createTimeline.test-harness.ts
packages/animator/src/timeline/createTimeline.ts
packages/animator/src/timeline/crossings.ts
packages/animator/src/timeline/entry.ts
packages/animator/src/timeline/fireEvents.ts
packages/animator/src/timeline/index.ts
packages/animator/src/timeline/length.ts
packages/animator/src/timeline/playhead.ts
packages/animator/src/timeline/sampleTrack.ts
packages/animator/src/timeline/targetStops.ts
packages/animator/src/timeline/timeline.fixture.ts
packages/animator/src/timeline/trackHolds.ts
packages/animator/src/timeline/types.ts

<!-- done: 4 findings, files read: 17 -->
