## The readout drops the widest text as soon as the playhead moves away
- where: packages/ui/src/components/Transport/readoutBounds.ts:13 (useReadoutBounds)
- scenario: Give the documented custom formatter a long cue name only over a narrow interval between sample points. Scrubbing into the cue widens the row, then leaving it shrinks the row immediately. The readout promises to retain the width of readings it has actually shown while mounted. Even previously sampled widths can be evicted after 64 distinct samples across duration changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: design
- cause: bounded history stores only sampled strings
- confidence: sure

## Making the transport read-only mid-drag leaves the previewed rate applied
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: Start at 1×, drag Rate to 2×, and have the host set readOnly before pointer-up. The nested slider cancels the edit and passes the original rate back through TransportRate, but the transport's outer callback gate refuses that onRateChange call. Once unlocked, the rate is still 2×. The scrub path already lets the nested slider deliver its putback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/TransportRate.tsx
- size: function
- cause: outer rate callback gate blocks the nested edit's putback
- confidence: sure

## An external off-list rate change moves the detents during a drag
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Drag from 1× toward 2× with offered rates [0.5, 1, 2]. While the pointer is down, call setTimeScale(0.75) on the bound handle. The rendered rates switch from [0.5, 1, 2] to [0.5, 0.75, 1, 2]. The active slider continues using detent indices, so index 2 now means 1× instead of 2×. The mapping should stay stable throughout the edit or the external update should end the edit.
- evidence: read
- severity: medium
- size: function
- cause: held detents are conditional on the current rate
- confidence: sure

## The Reverse switch stays stale when the animator reverses a paused timeline
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Mount AnimatedTransport on a paused timeline and call animator.setTimeScale(-1) from a separate control. The handle's playsBackward() flips through the animator's direction getter, but neither handle subscription fires and the transport has no pending frame while paused. The switch still reads off. Clicking it asks for reverse=true, which the handler ignores because the handle is already reversed.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: timeline snapshot depends on animator direction without observing its changes
- confidence: sure

## Canceling a timeline during a scrub can move its final playhead
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:79 (useTimelinePlayback)
- scenario: Scrub a live handle from 250 ms to 600 ms, then cancel it externally before release. The new disabled state cancels the slider edit, and Transport deliberately allows the slider's putback through onSeek. The hook calls seek(250) on the canceled handle, whose seek still changes its position. The disabled transport should retain the timeline's position at cancellation.
- evidence: read
- severity: medium
- size: line
- cause: seek callback lacks a canceled-handle check
- confidence: sure

## The fixture reports a reverse seam as stopped on later laps
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Give the fixture three passes, seek to 1250 ms on its 1000 ms timeline to enter lap two, reverse, seek to 0 in that lap, and resume. The fixture reports stopped, whereas the real handle is still advancing because it can cross the seam into the preceding lap. The existing playback test has to override advancing() to simulate this state.
- evidence: read
- severity: low
- size: function
- cause: fixture spends remaining passes without retaining the current lap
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
