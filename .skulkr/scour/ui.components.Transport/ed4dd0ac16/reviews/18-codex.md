## A wider time reading is forgotten as soon as the playhead moves
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: Use formatTime to display a long cue label between 5.2 and 5.4 seconds on a 10-second timeline. The samples at whole seconds miss it. The cell grows at 5.3 seconds and shrinks at 5.5 seconds, although formatTime promises the cell never shrinks while mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: current reading omitted from retained sizing candidates
- confidence: sure

## Duration edits can discard the widest time reading
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Start with a 120-second timeline and shorten it one second at a time through 110 seconds, keeping the Transport mounted. Each duration supplies eleven strings with a new denominator. The cap evicts the original 120-second readings, so a custom formatter that shows a long label at the original endpoint loses the extra width it had reserved, contrary to the mount-lifetime sizing guarantee.
- evidence: read
- severity: low
- size: design
- cause: eviction by insertion order without preserving maximum width
- confidence: sure

## Making Transport read-only during a rate drag leaves the preview applied
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: Drag the rate from 1× to 2× in a controlled Transport and set readOnly before release. The nested Slider cancels its edit and useDetents reports the starting rate through onRateChange. The outer hold gate drops that call because it treats it as a new change, leaving the rate at 2×. The canceled edit should restore 1×, as a scrub canceled by the same hold restores its starting position.
- evidence: read
- severity: medium
- size: line
- cause: nested rate rollback passes through a second hold gate
- confidence: sure

## A stopped transport misses animator-wide direction changes and keyed resumes
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Mount AnimatedTransport with a paused timeline, then call animator.setTimeScale(-1) without rerendering the parent. The Reverse switch stays off because the animator changes playsBackward() without emitting the handle subscription, and the stopped transport requests no frames. Likewise, animator.resumeKey on a keyed paused timeline can start it while the transport remains on Play with a stationary readout. These controls should track the handle's live state.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/engine/table.ts
- size: design
- cause: playback subscriptions omit changes made through animator controls
- confidence: sure

## Canceling a timeline mid-scrub lets the rollback move its canceled playhead
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:79 (useTimelinePlayback)
- scenario: Drag a paused timeline from 250 ms to 500 ms, then call handle.cancel() during the drag. The disabled slider rolls back through the free onSeek callback, which seeks the canceled handle to 250 ms. TimelineHandle.seek changes its time even after cancel but skips sampling the targets. The disabled transport should preserve the position where playback was canceled instead of displaying a seek that never reached the targets.
- evidence: read
- severity: medium
- size: line
- cause: scrub callback seeks after cancellation
- confidence: sure

## An external rate change can remap the active drag's detents
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Offer 0.5×, 1×, 2× and 4× with an initial rate of 1.5×. Drag onto 2×, then set the handle to 3× externally before releasing. TransportRate abandons its held detents because they lack 3×, and moving back to index 2 now selects 2×. That index selected 1.5× when the drag began and should retain its meaning through the edit.
- evidence: read
- severity: low
- size: design
- cause: held detents discarded when an external rate is outside the list
- confidence: sure

## The timeline fixture turns a finite seek on an endless timeline into NaN
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Follow the playback tests' fakeHandle({ duration: () => Infinity }) setup and simulate an external seek to 500 ms. The fake computes zero laps times Infinity and returns NaN from time(). A live endless handle lands at 500 ms.
- evidence: read
- severity: low
- size: line
- cause: subtracts a zero-lap span of an endless duration
- confidence: sure

## The timeline fixture stops backward playback at the start of later passes
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Set the fake to loop twice, seek to 1500 ms, reverse, seek to 0 and resume. The fake says playback has stopped. A live two-pass timeline has already entered its second pass and runs backward from 0 into the preceding pass. The fixture cannot exercise this transport behavior without overriding advancing().
- evidence: read
- severity: low
- size: function
- cause: fixture tracks remaining passes without tracking the current pass
- confidence: sure

## Files read

packages/ui/src/components/Transport/AnimatedTransport.tsx
packages/ui/src/components/Transport/Transport.module.css
packages/ui/src/components/Transport/Transport.stories.module.css
packages/ui/src/components/Transport/Transport.stories.tsx
packages/ui/src/components/Transport/Transport.tsx
packages/ui/src/components/Transport/TransportRate.tsx
packages/ui/src/components/Transport/index.ts
packages/ui/src/components/Transport/readoutBounds.ts
packages/ui/src/components/Transport/timeText.ts
packages/ui/src/components/Transport/timelineHandle.fixtures.ts
packages/ui/src/components/Transport/useTimelinePlayback.ts

<!-- done: 8 findings, files read: 11 -->
