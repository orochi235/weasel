## checkClip never checks a timeline track's `window` or `shown`, so bindClip binds malformed ones
- where: packages/animator/src/timeline/clipShape.ts:117 (timeline)
- scenario: a clip whose timeline track has `"window": 5`, `"window": "ab"`, `"window": [0]` or `"shown": 3`. checkClip passes it, since `retiming` checks only rate, loop and remap and nothing calls `optionalString` on `shown`. bindTrack (clip.ts:144) then builds `window: [undefined, undefined]` (or `['a','b']`), or calls `binder.target(3)` with a number. A NaN or string window makes `t >= w[0] && t < w[1]` false everywhere (trackHolds.ts:146), so the nested timeline is silently never sampled. checkClip's contract is to refuse "a clip any field of which bindClip reads is of the wrong type", naming where; it should refuse these with `need(window === undefined || isPair(window), …'s window', 'is not two times')` and `optionalString(t.shown, …'s shown')`.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/clipShape.ts
- size: line
- cause: missing field checks
- confidence: sure

## A nested timeline's `window` stops its sampling but not its events, which still fire and book outside it
- where: packages/animator/src/timeline/fireEvents.ts:92 (createEventFirer), packages/animator/src/timeline/booking.ts:112 (visitPlacements)
- scenario: a TimelineTrack `{ at: 0, window: [100, 200], timeline: { tracks: [eventTrack with an event at t=50] } }`. trackHolds skips the nested tracks while `t` is outside `[100, 200)` and lets go of their targets. But `createEventFirer` and `visitPlacements` never read `track.window`, so the event at root 50 fires (and books) while the layer "does not exist". `TimelineTrack.window` is documented as "where it exists… as a Lottie layer's in and out points". Sampling and firing answer the same question, whether the nested timeline is present at `t`, in two different ways.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/booking.ts, packages/animator/src/timeline/types.ts
- size: function
- cause: window read only by the sampler
- confidence: likely

## A field-by-field sampled track returns the key's own object at a key time, and one shared object outside its keys
- where: packages/animator/src/timeline/sampleTrack.ts:136 (sampleTrack), packages/animator/src/timeline/sampleTrack.ts:51 (build)
- scenario: a track of `{x, y}` or number-array keys with no `interpolate`, `interpolator` or `target`. Between keys, `onTick` gets a fresh object from `axes.from`. At exactly a key's time it gets `exact.get(t)`, which is the key's own `value`. Before the first key or after the last it gets `b.first`/`b.last`, also the key's value. So an `onTick` that mutates or keeps its sample (a common pattern for poses) rewrites the keyframe, and the change persists in later samples and in `toClip`. `Built.fresh` exists so that "a caller changing its sample leaves the key alone", but that guard covers only interpolate and target tracks, so this decision is answered two ways.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/sampleTrack.ts
- size: function
- cause: fresh map not built for axes-lerped tracks
- confidence: likely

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

<!-- done: 3 findings, files read: 17 -->
