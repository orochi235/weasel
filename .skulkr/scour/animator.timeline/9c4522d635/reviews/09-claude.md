# animator.timeline findings

## A booking with no handle, left standing by a backward seek in the same lap, blocks the replayed crossing from booking
- where: packages/animator/src/timeline/booking.ts:182 (createBooker → scanTrack, `same`), packages/animator/src/timeline/booking.ts:217 (retract)
- scenario: an event at r=500 whose `book` returns nothing (fire-and-forget scheduling) is booked at playhead 450 (lookahead 100). The user calls `seek(0)`; `retract` keeps the booking (no handle, so it stands, as documented) and it plays at its old clock time. A seek back within a lap does not change `lap`, so when playback reaches 500 again, `bookings.some(same)` matches the standing booking on (event, lap, r, track, place) and the event is never booked for the replay. The doc comment on `BookerHost` ("a (lap, root time) pair names one crossing for good") does not hold across a backward seek. The same happens to a booking that has a handle and `when <= now`. Expected: the second crossing books again. The rule should keep standing bookings as dedupe keys only for a forward seek or a pause, which land before a crossing that has not been played yet.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: crossing identity reused after a backward seek
- confidence: likely

## A seek made from a sampled track's `onTick` inside a frame goes unnoticed by the rest of that frame
- where: packages/animator/src/timeline/createTimeline.ts:64 (tick)
- scenario: `tick` reads `finished` before sampling, and then runs `crossings.fire()` from the cursor that the seek placed. (1) On a wrapping frame `tail` is still set, so `fire` runs `events.to(tracks, duration)` from the seek's landing and fires every event in the span the seek skipped. (2) On a frame that does not wrap, `events.to(tracks, pos.time())` runs from the landing with `open` set, so an event exactly at the landing fires in that same frame. The `seek` doc says a seek "fires no event itself … an event exactly at t fires when playback next advances". (3) On the frame that reaches the end, if `onTick` seeks back to 0, `finished` is still true and `sought` is false, so `onDone` fires even though the timeline was restarted and keeps playing. Expected: a seek during sampling ends the frame's crossings, as a seek from an event handler does (unruled 2026-11-11).
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/crossings.ts
- size: function
- cause: no seek detection around sampler.apply
- confidence: likely

## A seek from an `onTick` is overwritten by the rest of the outer sampling pass
- where: packages/animator/src/timeline/trackHolds.ts:139 (createTrackSampler → visit)
- scenario: track A's `onTick` calls `handle.seek(t2)`. `sampleNow` runs a nested `sampler.apply` at t2, which places every target hold at t2's value. The outer `visit` then carries on with the tracks after A at the old `t`, and `place` writes the old frame's values over the seek's. A render made after `seek` returns shows those later tracks at the old time, which contradicts the `seek` doc ("a target they hold reads and shows the new value before seek returns"). Only `gone()` stops the outer pass; a seek does not.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/trackHolds.ts, packages/animator/src/timeline/createTimeline.ts
- size: function
- cause: re-entrant apply not detected
- confidence: likely

## A nested timeline's events fire and book outside its `window`, while its sampled tracks do not run there
- where: packages/animator/src/timeline/fireEvents.ts:90 (createEventFirer), packages/animator/src/timeline/booking.ts:113 (visitPlacements)
- scenario: a nested timeline with `window: [100, 300]` and an event track with events at 50 and 350. `trackHolds.visit` samples its tracks only inside `[in, out)` and lets its targets go outside it ("outside it no track of it is sampled"; a Lottie layer outside its in/out points does not exist). `createEventFirer` and `visitPlacements` never read `window`, so both events fire, and on a booking clock both are booked, while the layer is hidden. The same question (does this nested timeline exist at time t?) gets two answers in two places.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/booking.ts
- size: function
- cause: window honored only by sampling
- confidence: likely

## `bindClip` does not type-check a timeline track's `window` or `shown`, though it promises to refuse any field of the wrong type
- where: packages/animator/src/timeline/clipShape.ts:112 (timeline), packages/animator/src/timeline/clip.ts:140 (bindTrack)
- scenario: a clip from a file has `{ kind: 'timeline', at: 0, window: "ab", … }` or `window: [10]`. `checkClip` checks `at`, the retiming fields and the nested timeline, never `window`, and `bindTrack` copies `[track.window[0], track.window[1]]` into `['a', 'b']` or `[10, undefined]`. The sampler's `t >= window[0] && t < window[1]` is then false everywhere, so the nested timeline silently never plays. `shown: 5` passes a number to `binder.target`. Expected (bindClip's doc): throw, naming the track's window or shown.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clipShape.ts
- size: line
- cause: missing shape check
- confidence: sure

## A timeline revived at its end to play backward can finish at once, firing `onDone`
- where: packages/animator/src/timeline/createTimeline.ts:69 (tick, `finished`)
- scenario: a forward timeline finishes and retires at t = duration. The consumer calls `setTimeScale(-1)` and then `seek(duration)` to play it in reverse. `rearm` revives it (`atEnd(true)` is false) and rebases `offset = duration`. On any frame where the entry's clock reads what it read at the rebase (the revived row's first tick, if its clock starts at 0), `t === duration`, and `finished = pos.atEnd(false) && !parked` is true even though `rate < 0`. `onDone` fires, `done` is set, and `pos.time() < duration` is false, so the entry retires again without playing backward. `finished` ignores direction while `rewound` checks it. Expected: `finished` requires `rate >= 0`.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts
- size: line
- cause: end test ignores play direction
- confidence: likely

## `toClip`'s documented handle form drops the timeline's stated duration
- where: packages/animator/src/timeline/clip.ts:333 (toClip doc)
- scenario: the docstring tells callers to write `toClip({ tracks: handle.tracks(), loop: handle.loop() })` from a running timeline. A timeline created with `duration: 2000` whose last key is at 1000 round-trips to a clip with no `duration`, and `bindClip` then plays it for 1000 ms. The handle has no member that answers the stated duration, only the effective `duration()`. Expected: the example includes `duration: handle.duration()`, which is finite for any timeline a clip can hold.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts
- size: line
- cause: incomplete doc example
- confidence: sure

## `toClip` writes a remap curve holding non-finite points, which JSON turns into `null`
- where: packages/animator/src/timeline/clip.ts:281 (retimingToClip)
- scenario: a nested track with `remap: { curve: { bezier: [0.4, 0, Infinity, 1] } }` or `{ linear: [0, NaN, 1] }`. `retimingToClip` checks the window and length for finiteness but copies the curve through `JSON.parse(JSON.stringify(...))`, which silently turns the non-finite points into `null`. The clip then fails `bindClip`, or a key's bezier is refused, far from where it was written. Expected (toClip's doc): throw, naming where, on a value JSON cannot hold, as `easingOf` does for a key's bezier points.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts
- size: line
- cause: remap curve not finiteness-checked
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

<!-- done: 8 findings, files read: 17 -->
