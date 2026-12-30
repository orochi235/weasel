## Time readout shrinks after a wide intermediate reading
- where: packages/ui/src/components/Transport/Transport.tsx:94 (PlayheadReadout)
- scenario: Give a 10-second transport a formatter that includes a long cue name at 1500 ms and prints only the time elsewhere. Seek to 1500 ms and then to 1600 ms. The visible text widens the grid at 1500 ms, but the hidden sizer only contains whole-second samples and the cell shrinks on the next seek despite the documented mounted-lifetime width guarantee.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts, packages/ui/src/components/Transport/Transport.module.css
- size: design
- cause: displayed readings excluded from width history
- confidence: sure

## Width history can forget the widest sampled reading while mounted
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Use a custom formatter that includes a long title for the initial clip and emits distinct short time strings for each clip length thereafter. Keep the transport mounted and change the clip length enough times to collect over 64 distinct samples. The long initial title is evicted and the cell shrinks, despite the documented mounted-lifetime guarantee.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/Transport.module.css
- size: design
- cause: FIFO text retention used as a width watermark
- confidence: sure

## The Reverse switch stays stale after the animator reverses a paused timeline
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Mount AnimatedTransport for a paused timeline at mid-clip with handle scale +1, then call the owning animator's setTimeScale(-1) without rerendering the parent. The handle's playsBackward() becomes true, but neither handle subscription emits and no UI frame is pending. The switch stays unchecked, and clicking it asks for true, which the callback discards because the live handle is already backward.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: animator direction changes bypass the handle's playback subscription
- confidence: sure

## An external rate update remaps detent indices during a drag
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Start dragging across offered rates [0.5, 1, 2] and reach 1x at index 1. While the pointer remains down, use the same handle's setTimeScale(0.75) from another control. The held list is replaced by [0.5, 0.75, 1, 2] while the nested edit still tracks index 1. Moving to index 2 now reports 1x, although that index meant 2x when the drag began. The mapping should stay fixed for the edit or the edit should end before the mapping changes.
- evidence: read
- severity: medium
- size: function
- cause: held detents conditional on the latest external rate
- confidence: sure

## The timeline fixture treats the start of every reverse lap as stopped
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:52 (fakeHandle)
- scenario: Set loop to 2, seek to 1500 ms on the fixture's 1000 ms timeline, seek to 0, then reverse and resume. A live handle is at the start of its second lap and advances backward into the first. The fixture has spent the loop but retains no lap history, so it reports stopped and exercises the transport's rewind branch instead.
- evidence: read
- severity: low
- size: function
- cause: fixture drops lap history when it spends a pass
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

<!-- done: 5 findings, files read: 11 -->
