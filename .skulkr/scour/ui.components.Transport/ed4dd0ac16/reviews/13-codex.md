## The time readout forgets the widest text it actually displayed
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: A custom formatter displays a long cue label at 1250 ms in a 10000 ms timeline and short text elsewhere. The row widens when 1250 ms is displayed, then shrinks on the next reading because the sizer only keeps its sampled texts. The formatTime contract promises that the cell never shrinks while mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: displayed reading excluded from retained bounds
- confidence: sure

## Resizing the timeline can evict the widest retained reading
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Load a long timeline, then trim it repeatedly while keeping the transport mounted. Once the successive durations have generated 64 distinct shorter sample strings, the old wide samples are evicted and the cell can narrow despite its mounted-width guarantee.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: design
- cause: FIFO text retention loses the width high-water mark
- confidence: sure

## Canceling a timeline during a scrub can move its final playhead
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:79 (useTimelinePlayback)
- scenario: Start dragging a live timeline from 200 ms to 500 ms, then cancel its handle externally while the pointer is still down. The resulting disabled hold cancels the slider edit and replays the original position through the hold-exempt onSeek. The real handle's seek still updates time and emits playback changes after cancellation, so the stopped readout can jump to 200 ms. Once the handle is canceled, the transport should leave its position alone.
- evidence: read
- severity: medium
- size: line
- cause: scrub rollback seeks a canceled handle
- confidence: sure

## An external rate update can remap detents during an active drag
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Start at an off-list 0.75x with offered rates 0.5x, 1x and 2x, then drag to 1x to capture that detent list. While the drag is open, another control sets the handle to 1.5x. The held list is discarded for that render and index 2 now means 1.5x instead of 1x. The thumb can speak a different rate for the same index and the next move can select from the shifted list, although the edit promises a stable mapping.
- evidence: read
- severity: medium
- size: function
- cause: frozen detents conditional on the current controlled rate
- confidence: sure

## Seeking an endless fixture poisons its playhead
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Construct the endless handle used by the AnimatedTransport and AnimatedTimeline tests with duration returning Infinity, then seek to a finite 500 ms. With zero laps, zero times Infinity is NaN and time() returns NaN. The real handle lands at 500 ms.
- evidence: read
- severity: low
- size: line
- cause: subtraction of zero endless laps
- confidence: sure

## The fixture stops reverse playback at the start of every pass
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:52 (fakeHandle)
- scenario: Enable looping, seek to 1500 ms in a 1000 ms fixture, seek to 0 within that later pass, set rate to -1 and resume. The fixture reports stopped even though a real handle can advance backward into the preceding lap. A test using this fixture can falsely expect Play or a rewind at that seam.
- evidence: read
- severity: low
- size: function
- cause: reverse end check ignores traversed laps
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

<!-- done: 6 findings, files read: 11 -->
