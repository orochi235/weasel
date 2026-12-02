## A book-only event inside a retimed nested timeline never runs, and nothing warns
- where: packages/animator/src/timeline/booking.ts:118 (visitPlacements), packages/animator/src/timeline/fireEvents.ts:76 (createEventFirer)
- scenario: a timeline with `booking: { clock }` nests a timeline with `rate: 2` (or `loop`, or `remap`) holding an event `{ t: 50, book: (when) => audio.play(when) }` with no `fire`. `visitPlacements` skips retimed nested timelines ("fire as they are crossed and are not booked ahead"), and `fire` calls only `ev.fire?.()`; the one warning about `book` covers only a timeline with no booking clock. So the event does nothing at all, ever, with no message. `TimelineEvent.book` promises a run "once per crossing" on a timeline with a `booking`; the retimed case should either book at the crossing (late, as a long frame does) or warn as the unbooked case does.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/types.ts
- size: function
- cause: retimed placements excluded from booking with no fallback
- confidence: sure

## After a seek back within a lap, a booking still standing ahead of the new playhead suppresses the replay's booking, while `fire` fires the event again
- where: packages/animator/src/timeline/booking.ts:236 (retract), packages/animator/src/timeline/booking.ts:186 (scanTrack, `same`)
- scenario: playhead at 450 in lap 0, an event at r = 500 is booked; either `book` returned no handle, or `whenFor` clamped its `when` to `now` and the clock has since passed it (est lags `now` by a few ms of jitter). The user calls `seek(100)`. `retract` keeps the booking (it is ahead of 450, and `stopWhere` skips handle-less or `when <= now` bookings); `seek` resets the cursors to 100 but leaves `bookings` alone, and the booking is still "ahead" of 100. When playback reaches 500 again, `same` matches on (event, lap 0, r 500) and the crossing is not booked, so the sound plays only at its old clock time, now about 400 ms off. The event cursor in `fireEvents` was placed at 100 and fires the event again at the real crossing, so the two paths disagree. (lap, r) names one crossing only while the playhead never moves back inside a lap; a backward seek breaks that.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: crossing identity reused after backward seek
- confidence: likely

## Sampling a numeric-array or plain-object track exactly at a key hands out the key's own value
- where: packages/animator/src/timeline/sampleTrack.ts:136 (sampleTrack), packages/animator/src/timeline/sampleTrack.ts:114 (build)
- scenario: a track with keys `[{ t: 0, value: [0, 0] }, { t: 100, value: [10, 10] }, { t: 200, value: [0, 5] }]` and no `interpolate`. A sample at t = 50 is a fresh array built by `axes.from`; a sample at exactly t = 100 (a seek to a key, or a frame landing on one) returns the key's own array through `exact`, because the axes path never fills `fresh`. An `onTick` that mutates or reuses the array it is handed then rewrites the keyframe for every later sample. The interpolated path builds `fresh` for interior keys for exactly this reason ("so a caller changing its sample leaves the key alone"), so the two paths answer differently.
- evidence: read
- severity: low
- size: function
- cause: `fresh` built for interpolated and targeted tracks only
- confidence: sure

## `toClip`'s documented recipe off a running timeline drops a stated duration and records only the passes left
- where: packages/animator/src/timeline/clip.ts:322 (toClip doc)
- scenario: `toClip({ tracks: handle.tracks(), loop: handle.loop() })` on a timeline created with `duration: 1000`, whose tracks end at 600, and `loop: 3`, after one lap. The clip has no `duration`, so `bindClip` plays it 600 ms long, and `loop` is 2 (`loop()` reports passes left counting the current one), so the rebound clip plays one pass fewer than authored. The recipe should include `duration: handle.duration()`; the loop count it can recover is only the remaining one, which the doc should say.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts
- size: line
- cause: doc example omits duration; `loop()` is remaining passes
- confidence: sure

## `checkClip` accepts a root `loop` that is not a whole number, which then throws outside `bindClip`
- where: packages/animator/src/timeline/clipShape.ts:123 (checkClip)
- scenario: a clip file with `"loop": 2.5`. `checkClip` accepts any number, `bindClip` returns, and `animator.timeline(bound)` throws `RangeError: a timeline's loop is true, false or a whole number of passes` from `playhead.ts` `lapsOf`. `bindClip`'s contract is to refuse a field of the wrong type itself, naming it; this one gets through. Nested `loop` may be fractional (blits passes), so only the root check needs `Number.isInteger`.
- evidence: read
- severity: low
- size: line
- cause: root loop checked as number, not whole number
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

<!-- done: 5 findings, files read: 17 -->
