# Findings: animator.timeline

## A nested timeline's `shown` target is committed at 1 when its parent's window closes
- where: packages/animator/src/timeline/trackHolds.ts:152 (createTrackSampler visit) and :163 (apply sweep)
- scenario: Timeline A has `window: [0, 500)` and holds nested timeline B, which has `shown` and no window. At t < 500, B's `shown` hold shows 1. When the playhead passes 500, A's children are no longer visited, so B's shown track is not placed. The sweep in `apply` then calls `h.hold?.leave(true)`, which commits what the target was showing (1). B's content stays visible while B does not exist, because its parent doesn't. It should read 0, as it does when B's own window closes. The release on finish or cancel commits 1 the same way, even where the playhead stands outside an enclosing window.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/trackHolds.ts
- size: function
- cause: shown holds swept like sampled tracks, committing the last value instead of 0
- confidence: likely

## `toClip`'s documented call on a running timeline doesn't type-check and drops the timeline's duration
- where: packages/animator/src/timeline/clip.ts:334 (toClip doc)
- scenario: The doc says to call `toClip({ tracks: handle.tracks(), loop: handle.loop() })` on a running timeline. `TimelineHandle.tracks()` returns `readonly Track[]` (types.ts:184), and `BoundClip.tracks` is the mutable `Track[]`, so the example fails to compile. Even with a cast, it leaves out the timeline's stated `duration` (the handle exposes `duration()`, but the example never passes it). A timeline with trailing time after its last key comes back from `bindClip` shorter. No test exercises this form.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/clip.ts, packages/animator/src/timeline/types.ts
- size: line
- cause: doc example out of step with the handle's types; duration omitted
- confidence: sure

## `toClip` refuses `loop: Infinity`, which plays as endless and has a clip form (`true`)
- where: packages/animator/src/timeline/clip.ts:340 (toClip) and :291 (retimingToClip)
- scenario: `animator.timeline({ tracks, loop: Infinity })` is accepted: `lapsOf` passes `passesOf(Infinity)` through as endless, and `handle.loop()` answers `true`. `toClip({ tracks, loop: Infinity })` still throws "the timeline loops Infinity times, which JSON cannot hold". The same happens for a nested track with `loop: Infinity`. It should write `true`. The unruled.md entry of 2026-11-17 covers an infinite *duration*, which has no clip form; an endless loop does.
- evidence: read
- severity: low
- size: line
- cause: finiteOr applied to a loop count where Infinity means `true`
- confidence: likely

## A handle-less booking is booked twice when an edit changes its nested timeline's placement key
- where: packages/animator/src/timeline/booking.ts:91 (placeKey) and :187 (scanTrack `same`)
- scenario: A nested timeline with no `duration` and an event track whose `book` returns nothing (no handle) is playing with `booking`. An event within the lookahead has been booked. An `edit` then sets the nested timeline's `duration`, or narrows its `window`, without moving the event. `retract` can't stop the handle-less booking, so it stands. The placement key `${at}:${end}` now has a different `end`, so `same` (which compares `b.place === place`) no longer matches, and the rescan books the same crossing a second time. The event plays twice on the outside clock.
- evidence: read
- severity: low
- size: function
- cause: placement identity includes the end bound, which edits change without moving events
- confidence: likely

## A throwing `fire` handler escapes the frame, while a throwing `book` is caught and logged
- where: packages/animator/src/timeline/fireEvents.ts:77 (createEventFirer fire)
- scenario: An event's `fire` throws. The exception leaves `crossings.fire()` in the middle of `tick`: the cursor's `at` is never advanced, the later events of that frame never fire, `book` is skipped, and the next frame fires the thrown event again (the cursor still stands before it). The same event's `book` throwing is caught in `bookEvent` (booking.ts:113) with `console.error`, and playback goes on. One handler error is handled two different ways.
- evidence: read
- severity: low
- size: line
- cause: no try/catch around `ev.fire`, unlike `bookEvent`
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
