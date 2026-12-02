## A booking that stands survives a seek back and suppresses the replayed crossing, so the event is never booked again
- where: packages/animator/src/timeline/booking.ts:207 (createBooker → retract / seek; dedupe in scanTrack `same`, line 177)
- scenario: booked timeline, lookahead 100, event at t=500 whose `book` returns nothing (allowed: `EventBookingHandle | void`), or one with a handle whose `when` the clock has already reached. Playhead at 450 books it as (lap 0, r 500). Consumer calls `seek(0)`. `retract` keeps it (`ahead` is true, and `stopWhere` skips bookings with no handle or `when <= now`), `seek` clears only the cursors. Every later tick's `bookings.filter(ahead)` keeps it, since the playhead (now < 500) is behind it. When playback reaches 500 again, `bookings.some(same)` matches lap 0 / r 500 and the event is not booked: the replay is silent. Should be: a seek that lands behind a standing booking makes the next arrival a new crossing and books it (the "must not book twice" guard only applies to a seek that lands before the booking without passing back over its original crossing). Any transport "return to start" on a non-looping timeline reaches this for every no-handle event in the last lookahead window.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: dedupe identity (lap, r) outlives a seek back
- confidence: likely

## An event with only `book` inside a retimed nested timeline never runs on a booked timeline, and nothing warns
- where: packages/animator/src/timeline/booking.ts:114 (visitPlacements), packages/animator/src/timeline/fireEvents.ts:87 (createEventFirer)
- scenario: root timeline with `booking`, a nested `TimelineTrack` with `rate: 2` (or `loop`, or `remap`) holding an event whose binder answers `book` only (the usual shape for an audio cue from `bindClip`). `visitPlacements` skips retimed tracks, so the booker never books it; the firer only calls `ev.fire?.(lateBy)` (undefined here) and suppresses its "has `book` but no booking clock" warning because `booked` is true. The cue never sounds and nothing says so. On an unbooked timeline the same event at least warns. Should be: a crossed event in a retimed nested timeline is booked at its crossing (e.g. `book(clock.now())`, as a late booking), or the warning fires.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/crossings.ts
- size: function
- cause: book option dropped on the retimed path
- confidence: likely

## checkClip never checks a timeline track's `window` or `shown`, which bindClip reads
- where: packages/animator/src/timeline/clipShape.ts:105 (timeline), read at packages/animator/src/timeline/clip.ts:141 (bindTrack)
- scenario: a clip from a file with `"window": [100]`, `"window": "ab"` or `"shown": 7` on a timeline track. checkClip passes it; `bindTrack` copies `[track.window[0], track.window[1]]` → `[100, undefined]` (or `['a','b']`), so `t < window[1]` is always false and the nested timeline is never sampled, silently; `shown: 7` is handed to `binder.target(7)` as a name. Should be: refused naming the field, as `bindClip` promises for "a clip with a field of the wrong type" (needs `isPair` for `window` and `optionalString` for `shown`).
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clipShape.ts
- size: line
- cause: missing shape checks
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

<!-- done: 3 findings, files read: 17 -->
