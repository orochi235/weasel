## An unsampled playhead reading can widen the row and then let it shrink
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: On a 10-second timeline, a custom formatter shows a long cue name from 2.25s to 2.75s and short times elsewhere. The row widens while the cue is shown and shrinks once it passes. The readout promises to retain the width of readings it has shown.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx, packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: live reading omitted from sizing history
- confidence: sure

## Repeated duration edits can shrink a readout that promises to retain its width
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Open a timeline with a 100-second span, then shorten and adjust its duration through six distinct spans of around 2 seconds. Each span contributes up to 11 new strings, evicting the widest original reading once the history reaches 64. The readout can shrink despite staying mounted.
- evidence: read
- severity: low
- size: function
- cause: FIFO eviction discards the widest sample
- confidence: sure

## Holding the transport mid-drag leaves the preview rate applied
- where: packages/ui/src/components/Transport/Transport.tsx:119 (Transport)
- scenario: Start a rate drag at 1×, preview 2×, then make the transport read-only or disable it before releasing. The nested slider cancels and the detent edit calls back with 1×, but the outer hold refuses that `onRateChange` call. The timeline stays at the previewed 2× instead of restoring 1×, while a scrub interrupted by the same hold can restore its starting value.
- evidence: read
- severity: medium
- size: line
- cause: outer hold also gates the nested rate editor's rollback
- confidence: sure

## An external rate change can remap the detents under an active pointer
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Drag from a handle's off-list 0.75× rate to the 1× detent. Before releasing, set the handle to 1.5× from a separate control. Because the held list lacks 1.5×, the component replaces 0.75× with 1.5× in the active list. The old 1× index now means 1.5× and other indices can also change meaning during the same edit, despite the promised fixed mapping.
- evidence: read
- severity: medium
- size: function
- cause: external rate invalidates the active detent list
- confidence: sure

## An idle transport misses changes to the animator's direction
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Pause a timeline halfway through, then call `animator.setTimeScale(-1)`. The handle's `playsBackward()` immediately flips, but the animator's direction change does not emit either handle subscription and the paused timeline has no transport frame pending. Reverse stays unchecked until another render. Clicking the stale switch can send a direction the handle already has and do nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/useTimelinePlayback.ts, packages/animator/src/timeline/createTimeline.ts, packages/animator/src/engine/table.ts
- size: design
- cause: handle subscriptions omit animator-wide direction changes
- confidence: sure

## The timeline fixture treats a reverse lap boundary as the start of the timeline
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)
- scenario: Set a two-pass loop, seek to 1500ms on the 1000ms timeline, then seek to 0ms and resume at −1×. The real timeline still stands in its second lap and can play into its first. The fixture reports it has stopped, so a transport test using it takes the rewind path.
- evidence: read
- severity: low
- size: function
- cause: fixture spends passes without retaining the current lap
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
