# Findings: animator.timeline

## A seek back leaves standing bookings in place, so the replay of those events is never booked
- where: packages/animator/src/timeline/booking.ts:213 (createBooker → retract), with the identity skip at booking.ts:180 (scanTrack)
- scenario: a timeline with `booking` (lookahead 100) and an event at t = 500 whose `book` returns nothing (or returns a handle whose `when` the clock has already reached). At playhead 450 the event is booked. The user seeks to 0. `retract` keeps that booking, since it is still ahead of the new playhead, and `seek` does not drop it. Playing forward again, the scan reaches t = 500 at playhead 400, finds `bookings.some(same)` true for the same (lap, r, track, place), and skips it. The booking then leaves the list only once the playhead passes 500 again. Result: the event sounds once, about 50 ms after the seek, at the old `when`, and is silent on the replay. It should be booked again for the second crossing. (lap, r) names one crossing only while the playhead moves forward. A backward seek within a lap reuses the same pair.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: crossing identity (lap, r) is not unique across a backward seek
- confidence: likely

## A nested timeline's `window` hides its sampled tracks but not its events: firing and booking ignore it
- where: packages/animator/src/timeline/fireEvents.ts:84 (createEventFirer), packages/animator/src/timeline/booking.ts:108 (visitPlacements); compare trackHolds.ts:150 (visit)
- scenario: take a nested `TimelineTrack` with `window: [0, 200]` whose timeline has an event track with an event at t = 300, with no duration. The sampler skips every track of the nested timeline from parent time 200 on, because the window says the layer does not exist there. Firing and booking still cross and fire or book the event at 300. The question "is this nested timeline present at parent time t" gets one answer from sampling and another from events. A layer that no longer exists should not fire its markers or book its sounds.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts, packages/animator/src/timeline/booking.ts
- size: function
- cause: window applied only in trackHolds' visit
- confidence: sure

## `bindClip` does not check a timeline track's `window` or `shown`, so a wrong-typed one binds silently
- where: packages/animator/src/timeline/clipShape.ts:105 (timeline, the `kind === 'timeline'` branch); consumed at packages/animator/src/timeline/clip.ts:136 (bindTrack)
- scenario: a clip from a file has `"window": [0]`, `"window": "0,9"` or `"window": {"in":0}`, or has `"shown": 3`. `checkClip` passes it. `bindTrack` then copies `[w[0], w[1]]`, giving `[0, undefined]` or `['0', ',']`. In `trackHolds`, `t < undefined` is false, so the nested timeline is never shown and never sampled. A numeric `shown` goes to `binder.target(3)`. `bindClip` promises to throw on a field of the wrong type, naming it. `window` and `shown` are the only timeline-track fields it reads unchecked.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/clipShape.ts
- size: line
- cause: missing shape checks for window/shown
- confidence: sure

## A finished timeline revived to play backward from its end finishes on its first frame
- where: packages/animator/src/timeline/createTimeline.ts:65 (tick, `finished`)
- scenario: a timeline plays to its end and retires (t = duration). The consumer calls `setTimeScale(-1)` and `seek(duration)`. `rearm` revives it, since `atEnd(backward)` is false at t = duration, and `rebase` sets offset = t. On the re-registered entry's first frame, virtualNow has not moved from 0, so t = duration again. `finished = pos.atEnd(false) && !parked` is true even though rate < 0. `onDone` fires, `pos.time() < pos.duration()` is false, and the entry retires before it has moved backward at all. Reaching the forward end should not count as finishing while the rate is negative. `finished` needs `rate >= 0`, as `rewound` checks `rate < 0`.
- evidence: read (did not confirm that the first frame after registration delivers an unchanged virtualNow)
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts
- size: line
- cause: end test ignores direction
- confidence: likely

## An edit that changes a nested timeline's duration books its standing events a second time
- where: packages/animator/src/timeline/booking.ts:81 (placeKey), with the identity check at booking.ts:179 (scanTrack)
- scenario: a booked event on a track nested under a timeline track has `book` returning no handle, so it stands, and it is still ahead of the playhead. `edit` changes the nested timeline's `duration` (for example 400 → 500). `retract` keeps the no-handle booking under place `"at:400"`. The next scan names the placement `"at:500"`, finds no cursor and no booking with that place, and books the same crossing again. The event plays twice. Nothing else about the placement changed, so a change in where it stops should not make it a new run of events.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: placement identity includes its end
- confidence: likely

## `toClip` refuses `loop: Infinity`, a valid endless loop, instead of writing it as `true`
- where: packages/animator/src/timeline/clip.ts:340 (toClip), packages/animator/src/timeline/clip.ts:286 (retimingToClip)
- scenario: a timeline or nested track written by hand with `loop: Infinity` plays forever (`passesOf(Infinity)` is endless, and `playhead.lapsOf` accepts it). `toClip` throws "the timeline loops Infinity times, which JSON cannot hold". It could write `true`, the same policy in a form JSON holds.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts
- size: line
- cause: finite check applied where an equivalent JSON form exists
- confidence: sure

## The same `TimelineTrack` object listed twice in one tracks array shares one hold per target
- where: packages/animator/src/timeline/trackHolds.ts:147 (visit, `placementId`)
- scenario: `tracks: [nested, nested]`, where `nested` is one `TimelineTrack` object whose window or timing makes the two placements sample differently, or that is the same object with `at` read twice. Both get the path `/<id>`, so `place` finds the same `Held` for each track inside. The second visit overwrites the first's value and `t`, and only one hold opens per target. The comment says one track nested in two places is two runs. That holds when two `TimelineTrack` objects share a timeline, but not when one object appears twice. Booking keys placements by an occurrence count and so separates them.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/trackHolds.ts
- size: line
- cause: placement keyed by object identity, not occurrence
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

<!-- done: 7 findings, files read: 17 -->
