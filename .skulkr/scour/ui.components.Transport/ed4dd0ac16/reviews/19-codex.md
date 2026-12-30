## Time readout can shrink when a wide sample ages out
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Mount a content-sized transport with a custom formatter that prints a long title for the first clip and short timecodes for later clips. Update the duration across clips without remounting. Once more than 64 distinct sampled strings have accumulated, the old wide sample drops out, and the readout and row can shrink despite the documented mounted-width guarantee.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: design
- cause: count-based eviction discards the maximum width
- confidence: sure

## An unusually wide live time reading is forgotten on the next frame
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: Use a formatTime that includes a long cue label only between 4200 and 4300 ms in a 10000 ms clip. When playback passes through the cue the visible grid item widens the cell. After the cue the row shrinks again and widens again on the next pass. Only the endpoint and tenth-duration samples are retained, despite the documented first-appearance sizing guarantee.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: current reading omitted from retained widths
- confidence: sure

## The scrub thumb can announce the old time while displaying a new position
- where: packages/ui/src/components/Transport/Transport.tsx:174 (Transport)
- scenario: Start a scrub at 1 second and drag to 3 seconds with a caller that batches its onSeek updates to the next frame. Slider immediately shows its 3-second draft, but Transport passes a fixed valueText from the 1-second prop, so the thumb still announces 1 second. Slider supports a valueText function evaluated against the displayed draft.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: spoken text captured from the controlled prop
- confidence: sure

## A paused transport misses reversal at the animator level
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Mount AnimatedTransport on a paused timeline at an interior time with a forward scale. From a separate control call animator.setTimeScale(-1). The handle now reports playsBackward() true, but neither of the subscribed handle events fires and the transport has no frame pending. Reverse stays off. Its first click requests true, which is already the live direction, so that click does nothing.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: animator direction changes bypass the transport's subscription
- confidence: sure

## An external rate change can remap detents during a drag
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Start at 0.75 with offered rates [0.5, 1, 2], then drag to 1. The edit captures [0.5, 0.75, 1, 2]. Before release, set the controlled rate externally to 1.5. The active track switches to [0.5, 1, 1.5, 2], so the previewed rate 1 moves from two-thirds of the track to one-third and subsequent moves use new rate meanings. The captured detents are supposed to stay at their positions until the edit ends.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: held list depends on the live rate
- confidence: sure

## Seeking an endless timeline with the fixture changes its time to NaN
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:34 (fakeHandle)
- scenario: Set up the endless timeline as useTimelinePlayback.test.tsx does with fakeHandle({ duration: () => Infinity }), then have the host seek to 500 ms. The real timeline lands at 500 ms. The fixture subtracts zero laps times Infinity and publishes NaN through time(), making the transport readout and playback state wrong in a test of this sequence.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: zero laps multiplied by an endless duration
- confidence: sure

## The handle fixture stops at the start of a later lap during reverse playback
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Set loop to 2 on a 1000 ms timeline, seek to 1250 to enter the second lap, then seek to 0, reverse and resume. The real handle advances back into the earlier lap. The fixture reports advancing() false, so pressing Play in the fixture seeks to the end even though the equivalent real transport has no need to rewind. The existing earlier-lap test has to override advancing() to exercise that path.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: lap position missing from the fixture
- confidence: sure

## The fixture exposes a checkpoint method in its type that throws when called
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:54 (fakeHandle)
- scenario: A test uses the documented TimelineHandle checkpoint protocol with fakeHandle(), calling checkpoint() before a sequence of seeks. TypeScript accepts the call, but it throws because the asserted handle never defines checkpoint by default.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: type assertion masks a missing method
- confidence: sure

## Disabling the transport mid-drag discards the rate rollback
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: In a controlled transport at 1×, drag the rate thumb to 2×, then switch the transport to read-only before releasing. The nested slider cancels the edit and useDetents sends 1× back through onRateChange. The outer hold treats that callback as a commit and blocks it, so the owner stays at the previewed 2×. The nested slider already enforces the hold and needs to deliver the rollback as it does for position.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: outer callback gate blocks the nested rate putback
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

<!-- done: 9 findings, files read: 11 -->
