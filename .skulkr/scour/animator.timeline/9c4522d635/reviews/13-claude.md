## A standing booking inside a nested timeline is booked a second time after an edit changes that timeline's duration or window end
- where: packages/animator/src/timeline/booking.ts:184 (createBooker → scanTrack, `same`)
- scenario: timeline with `booking`, a nested `TimelineTrack` holding an event whose `book` returns no handle (a booking that "stands", e.g. a fire-and-forget one-shot). Playhead at 0, event at nested time 50 is booked. `handle.edit(() => { nested.timeline.duration = 300 })` (was 200), or a change to `window[1]`. `placeKey` builds the placement key from `${at}:${end}`, and `end` includes `from + nestedLength(timeline)` and the window's end, so the key changes. On the next tick the cursor lookup misses and falls back to `start` (the playhead), the scan reaches the event again, and `same` compares `b.place === place`, so the standing booking with the old key does not match. `book` runs a second time for the same crossing. The event's root time did not move. The doc on `TimelineEvent.book` promises "once per crossing".
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/booking.ts
- size: function
- cause: booking identity includes a placement key derived from the placement's end, which an edit can change
- confidence: likely

## An edit that shortens the duration clamps the playhead but leaves the event cursor past it, so events are skipped when the duration grows again
- where: packages/animator/src/timeline/createTimeline.ts:140 (edit), packages/animator/src/timeline/playhead.ts:97 (setDuration)
- scenario: a non-looping timeline is playing at t = 900 (event cursor `at` = 900) with events at 600 and 800. `edit` removes the last key, so the duration becomes 500. `setDuration` clamps the playhead to 500 and the timeline finishes. A second `edit` (undo) restores the duration to 1000. `rearm` revives it and playback runs from 500. The `EventCursor` still stands at 900, so `fire` uses `firstAfter(events, 900)` and the events at 600 and 800 never fire. The booker does fire them: `retract` → `rewind` pulls its cursors back to the playhead, so a `book` event in that span is booked while its `fire` is skipped. The same decision gets two different answers.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/crossings.ts
- size: function
- cause: setDuration moves the playhead without placing the event cursor
- confidence: likely

## A `book`-only event inside a nested timeline with a rate, loop or remap never runs, with no warning
- where: packages/animator/src/timeline/booking.ts:121 (visitPlacements), packages/animator/src/timeline/fireEvents.ts:78 (createEventFirer)
- scenario: a timeline with `booking`, and a nested track `{ kind: 'timeline', rate: 2, timeline: { tracks: [{ kind: 'event', events: [{ t: 50, book }] }] } }`. This is the shape `@weasel-js/audio` cues take, `book` with no `fire`. `visitPlacements` skips every retimed nested track, so the event is never booked. The firer reaches it but only calls `ev.fire?.()`, so `book` is never called. The unbooked warning fires only when the timeline has no booking clock (`!booked`), so nothing is logged and the cue is silently dropped. The `remap` doc says such events "are not booked ahead". That reads as booked late at the crossing, not dropped.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/fireEvents.ts
- size: function
- cause: retimed placements excluded from booking with no fallback booking at the crossing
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
