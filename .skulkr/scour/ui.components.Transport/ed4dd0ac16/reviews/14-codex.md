## A live formatted time can widen the readout again after it has shrunk
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: A custom formatter adds a long cue label for a short span between two sampled positions. The live text widens the cell while the cue is active, and the cell shrinks immediately afterward because the sizing history never receives the displayed reading.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: sizing history records only sampled text
- confidence: sure

## Changing the duration can evict the widest readout sample and shrink the cell
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: A timeline editor starts with a long duration and then repeatedly shortens it, producing more than 64 distinct sampled strings. The original wide readings are evicted and the readout can shrink during the same mount, contrary to its documented sizing behavior.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: design
- cause: eviction by insertion order discards the width maximum
- confidence: sure

## Holding the transport during a rate drag leaves the preview rate applied
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: Drag the rate from 1x to 2x and disable the transport or make it read-only before release. The nested slider cancels and the detent edit tries to send 1x back through its input callback. The transport blocks that callback under the new hold, leaving the timeline at 2x after the canceled edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/TransportRate.tsx
- size: line
- cause: rate restoration passes through a held callback
- confidence: sure

## Rate detents can change under the pointer during an active edit
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Drag a live timeline's rate thumb while another control sets that same timeline to a rate absent from the captured list, such as 1.3x. The transport replaces the captured list with one containing the new rate, shifting the index of detents to its right while the drag is still open. The same pointer position can then refer to a different rate despite the documented fixed mapping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the captured list is conditional on the current controlled rate
- confidence: sure

## The playback fixture stops at the start of a later pass during reverse playback
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Unpause a three-pass timeline, seek to 1500 ms with a 1000 ms duration, seek to 0 within the current pass, and reverse it. At the start of a later pass, the real playhead can move backward into the preceding pass. The fixture determines advancement from local time alone and reports stopped when local time is zero, so playback tests cannot rely on the fixture's reverse seam behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the fixture has no current pass index
- confidence: likely

## Seeking in the endless timeline fixture corrupts its playhead
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Override duration with an endless timeline's Infinity and seek to 500 ms. There are zero laps, but the fixture subtracts zero times Infinity and stores NaN. A real endless timeline keeps the finite 500 ms position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: multiplying an endless duration by zero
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
