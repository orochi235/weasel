## A longer live time label is forgotten on the next frame
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: For a 10-second clip, format the interval from 4.2 to 4.8 seconds as “Approaching the first checkpoint” and other times as short seconds labels. The row expands at 4.2 seconds and shrinks after 4.8 seconds. The formatter contract says the row retains the width once shown.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: sizing history records samples only
- confidence: sure

## Editing the span enough times evicts its widest retained label
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Mount a readout with a custom formatter whose initial end label includes a long clip title. Keep the readout mounted, switch to short duration-specific labels, and resize the clip several times. Once more than 64 distinct sample strings have passed through, the original widest label drops from the sizing grid and the cell shrinks despite the documented guarantee.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: retaining recent strings instead of the maximum width
- confidence: sure

## Switching to read-only mid-drag leaves the previewed playback rate applied
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: Start a rate drag at 1×, move to 2×, and make the enclosing scope read-only while the pointer is down. Slider cancels and useDetents reports 1× to restore the start, but Transport's held callback drops that write. The handle stays at 2×. Scrubbing already passes its rollback through the outer gate.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: nested rate rollback gated as a fresh edit
- confidence: sure

## Canceling a timeline during a scrub can move its displayed position away from the committed sample
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:79 (useTimelinePlayback)
- scenario: Drag the scrubber from 0 to 500 ms, then call handle.cancel() before releasing the pointer. The animator commits the sample at 500 ms. The disabled slider cancels its edit and reports 0 through Transport's free onSeek. TimelineHandle.seek still changes the canceled handle's position but skips sampling, so the disabled transport shows 0 while the scene holds the 500 ms sample.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: rollback can seek a canceled handle
- confidence: sure

## The timeline fixture turns finite seeks on endless clips into NaN
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Use fakeHandle({ duration: () => Infinity }), as the unbounded AnimatedTimeline test does, and retain its default seek. Seeking to 500 ms computes zero laps and subtracts zero times Infinity, so time() becomes NaN. The real handle lands at 500 ms. The current test replaces seek with a spy and misses the faulty fixture path.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: multiplying zero laps by an endless duration
- confidence: sure

## The timeline fixture throws on the declared checkpoint operation
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:54 (fakeHandle)
- scenario: Take a playback checkpoint from the fixture before seeking to another pass, as the TimelineHandle contract documents. The call typechecks but throws because the asserted TimelineHandle lacks checkpoint entirely.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: type assertion hides a missing method
- confidence: sure

## A paused transport misses an animator-wide direction change
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:31 (useTimelinePlayback)
- scenario: Mount the transport for a paused handle with a positive scale, then call animator.setTimeScale(-1) while it stays paused. The handle's playsBackward() reads the new direction, but the animator clock change emits neither subscribed event and the transport's frame loop is idle. The Reverse switch stays off until another render. Clicking the stale switch can also do nothing because the handler sees that the requested direction is already in effect.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: playback subscription omits changes to the upstream clock direction
- confidence: sure

## The fixture stops at the start of a later pass during reverse playback
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Enable looping, seek to 1250 ms on the fixture's 1000 ms timeline, set the rate to -1 and resume. At the second pass's start, a real handle can continue into the previous pass. For a fixture exposing that seam through its supported time override, advancing() reports false from time() alone. The hook test for this case has to replace advancing explicitly to represent the real behavior.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: seek discards the lap index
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
