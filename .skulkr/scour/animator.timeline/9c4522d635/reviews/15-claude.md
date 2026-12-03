# Findings: animator.timeline

## An event handler that pauses the timeline has the frame rebook everything the pause just retracted
- where: packages/animator/src/timeline/createTimeline.ts:69 (createTimeline tick → crossings.book)
- scenario: an event's `fire` calls `handle.pause()` (pause at a marker) on a timeline with `booking`. `pause()` calls `crossings.retract()`, which stops every booking ahead and rewinds the booker's cursors to the playhead. `fire()` returns false (a pause does not move the cursor), so the same tick goes on to `crossings.book(virtualNow)`, which calls `booker.tick(virtualNow, rate)` with the `rate` captured by `frame()` before the handler ran (still > 0). The booker rescans from the playhead and books every event within `lookahead` again, with fresh handles. Only the next frame (scale 0, `clock.halt()` true) stops them, and `stopWhere` spares any booking whose `when <= now` — so an event lying within about one frame after the pause point is booked and sounds while the timeline is paused. Expected: once a handler has paused the timeline, the frame books nothing.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/crossings.ts
- size: line
- cause: stale frame rate after a handler changes playback
- confidence: likely

## A booking that stands across a seek back suppresses the booking of the replayed crossing
- where: packages/animator/src/timeline/booking.ts:178 (scanTrack, `same`) with booking.ts:221 (retract)
- scenario: playing with `booking`, an event at r = 500 is booked at playhead 450, and its `book` returns no handle (or returns one whose `when` the clock has already reached, which `stopWhere` keeps). The user seeks back to 0 in the same lap. `retract` keeps the booking (it cannot be stopped), and every later tick keeps it because `ahead` still holds (lap 0, r 500 is after the playhead at 0). When playback reaches 500 again, `bookings.some(same)` matches the old booking on (event, lap, r, track, place) and skips it, so the replay's crossing is never booked: the event sounded once at the old clock time and is silent on the actual replay. Expected: a booking whose time has been reached, or that a seek moved the playhead away from, does not stand in for the next crossing; `TimelineEvent.book` promises "once per crossing".
- evidence: read
- severity: medium
- size: function
- cause: crossing identity (lap, r) does not change on a seek back within a lap
- confidence: likely

## `toClip`'s own recipe for a running timeline drops its stated duration and writes the passes left, not the loop authored
- where: packages/animator/src/timeline/clip.ts:327 (toClip doc comment)
- scenario: the docstring says to call `toClip({ tracks: handle.tracks(), loop: handle.loop() })` on a running timeline. A timeline created with `duration: 2000` whose keys end at 1000 yields a clip with no `duration`; `bindClip` of that clip plays for 1000 ms. `handle.loop()` answers the passes still left (`loopsLeft + 1`), so a `loop: 3` timeline saved during its third pass is written as `loop: 1`. Expected: the recipe round-trips the timeline — include `duration: handle.duration()`, and say the loop written is what remains (or give a way to read the policy as set).
- evidence: read
- severity: medium
- size: line
- cause: doc example omits duration; loop() reports remaining passes
- confidence: sure

## A sampled track's `onTick` that seeks on a wrap frame fires the whole span from the seek point to `duration`, and can fire `onDone` for a timeline it rewound
- where: packages/animator/src/timeline/createTimeline.ts:63 (createTimeline tick) with crossings.ts:46 (fire)
- scenario: `sampler.apply` runs before `crossings.fire()`. If an `onTick` calls `handle.seek(0)` on a frame that wrapped forward, `crossings.sought` places the cursor at 0 (open) but leaves `tail` set, so `fire()` then runs `events.to(tracks, duration)` from 0 and fires every event of the lap in one frame. On a frame that finished (`finished` was computed before sampling), the seek back makes `fire()` return false (no handler moved the cursor *during* firing), so `onDone` runs and `playbackChanged` emits for a timeline now playing again at 0. Expected: a seek made during sampling ends the frame's crossings, as a seek made during firing does (`sought`).
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/crossings.ts
- size: function
- cause: seek during sampling not detected as `sought`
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

<!-- done: 4 findings, files read: 17 -->
