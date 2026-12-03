# Findings: animator.timeline

## A nested timeline's `window` stops its sampling but not its events: they still fire and book outside it
- where: packages/animator/src/timeline/fireEvents.ts:98 (createEventFirer, non-retimed nested branch); packages/animator/src/timeline/booking.ts:115 (visitPlacements)
- scenario: `{ kind: 'timeline', at: 0, window: [100, 300], shown, timeline: { tracks: [{ kind: 'event', events: [{ t: 20, fire }, { t: 400, fire }] }] } }`. The sampler (trackHolds.ts:145) skips every track of the nested timeline outside `[100, 300)` and drops `shown` to 0, so the layer does not exist there; but `fire` still runs at 20 and 400 (and `book` books them), since neither the firer nor the booker reads `window`. A Lottie-style layer's sound or marker plays while the layer is hidden. One decision ("does the nested timeline exist at t?") is answered two ways: yes for events, no for samples.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/booking.ts
- size: function
- cause: window only checked in the sampler
- confidence: likely

## `bindClip` reads a nested track's `window` and `shown` without checking their type
- where: packages/animator/src/timeline/clipShape.ts:108 (timeline, `kind === 'timeline'` branch)
- scenario: a clip file with `"window": 5` or `"window": "ab"` on a timeline track passes `checkClip`; `bindTrack` (clip.ts:144) copies it to `[undefined, undefined]` or `['a', 'b']`, and the sampler's `t >= window[0] && t < window[1]` is then always false, so the nested timeline is silently never sampled and its `shown` held at 0. A `"shown": 3` is handed to `binder.target(3)` as a non-string. `checkClip`'s contract is to throw, naming where, on any field `bindClip` reads with the wrong type; it checks `at`, rate, loop and remap here but not `window` (should be `isPair`) or `shown` (`optionalString`).
- evidence: read
- severity: medium
- size: line
- cause: missing shape checks
- confidence: sure

## `toClip`'s documented "off a running one" call drops the timeline's duration and does not typecheck
- where: packages/animator/src/timeline/clip.ts:325 (toClip docstring)
- scenario: the docs say `toClip({ tracks: handle.tracks(), loop: handle.loop() })`. `handle.tracks()` returns `readonly Track[]`, which is not assignable to `BoundClip.tracks: Track[]`, so the example fails to compile as written. Cast through, it still leaves out `duration`: a timeline created with `duration: 1000` whose tracks end at 600 round-trips to a clip that plays 600 ms, cutting the tail and moving every loop seam. The example needs `duration: handle.duration()` (and a readonly-accepting parameter type).
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts, packages/animator/src/timeline/types.ts
- size: line
- cause: doc example omits duration; readonly mismatch
- confidence: sure

## `setTimeScale` (and `resume`) on a finished timeline never puts it back on the table, so it cannot be played backward from its end
- where: packages/animator/src/timeline/createTimeline.ts:121 (setTimeScale handle method)
- scenario: a timeline plays to its end; `tick` retires it. The consumer calls `setTimeScale(-1)` to play it back. `rearm` already decides "at the end" by `wantScale() * direction() < 0` (so a reversed timeline at `duration` would be revived), but only `seek` and `edit` call `rearm`; `setTimeScale` just stores the scale on a handle the animator no longer ticks, and the timeline stays parked at `duration` with no error. The same holds after rewinding to 0 at a negative scale and then setting a positive one, and when the animator's `direction()` flips. It only plays after an unrelated `seek(time())`.
- evidence: read
- severity: medium
- size: function
- cause: rearm not called on scale change
- confidence: likely

## A seek made from a sampled track's `onTick` during a frame is not seen as a seek by that frame's firing
- where: packages/animator/src/timeline/createTimeline.ts:69 (tick); packages/animator/src/timeline/fireEvents.ts:37 (createEventCursor.to)
- scenario: `tick` samples (`sampler.apply`) before `crossings.fire()`. An `onTick` that calls `handle.seek(x)` places the event cursor at `x` before `events.to` captures `was = places`, so the frame does not count as sought: the event at exactly `x` fires on that same frame (the seek docs say it fires when playback next advances), on a wrapping frame the tail flush fires everything from `x` to `duration`, and on the last frame `finished` is still true with `sought` false, so `onDone` runs although the handler just sent the playhead back. Event handlers that seek are handled (unruled 2026-11-11); `onTick`, which the same ruling's `seek` path calls, is not.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/crossings.ts
- size: function
- cause: seek detection starts after sampling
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

<!-- done: 5 findings, files read: 17 -->
