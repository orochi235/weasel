## The time readout shrinks after an unsampled wide reading
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: A formatter adds a cue name at 1250 ms on a 12000 ms timeline. The live readout widens at the cue and shrinks when playback leaves it. The documented width should retain that reading once it has appeared.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: Sizer retains sampled strings and never receives the current formatted string.
- confidence: sure

## An external rate change can remap detents mid-drag
- where: packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)
- scenario: Begin dragging with the default choices, then set the live handle to 1.5x from another control while the pointer is still down. The displayed detent list inserts 1.5x and shifts the 2x and 4x detents. Once another pointer move selects a rate in the original list, the inserted detent disappears again. Detents are documented to keep their meaning through the edit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: Choosing between current and frozen detents by current rate membership.
- confidence: likely

## Disabling the transport mid-drag leaves the previewed rate applied
- where: packages/ui/src/components/Transport/Transport.tsx:120 (Transport)
- scenario: Drag the rate from 1x to 2x, then make the transport read-only before release. The inner slider cancels its edit and useDetents sends 1x back through TransportRate. Transport's outer hold treats onRateChange as a commit and drops that rollback, leaving 2x applied after cancellation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Rate callbacks go through a second hold gate that cannot recognize nested slider rollback.
- confidence: sure

## Old sampled widths can be evicted and shrink the mounted readout
- where: packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)
- scenario: Fit the readout to a 100-second timeline, then keep it mounted while selecting timelines with successively shorter durations. Once 64 distinct strings have arrived since the widest reading, that reading is dropped and the row can shrink, despite the documented lifetime width guarantee.
- evidence: read
- severity: low
- fix:
- size: design
- cause: Eviction by string age regardless of measured width.
- confidence: sure

## The Reverse switch stays stale when the animator reverses a paused timeline
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback)
- scenario: Render a paused timeline with Reverse off and call the owning Animator's setTimeScale(-1) externally. The handle now reports playsBackward() as true, but the animator-wide change emits neither subscribed handle event and the transport has no pending frame loop. The switch remains off until another render. A click on the stale switch asks for true, which the handler sees as already set and ignores.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: Handle direction reads animator state that its playback subscription does not observe.
- confidence: sure

## The fake timeline turns a valid seek on an endless timeline into NaN
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Construct fakeHandle({ duration: () => Infinity }) and call seek(500). The fixture already supports the endless duration override used by playback tests. It reports NaN because it subtracts zero laps times Infinity. The real handle's landing helper returns 500 for zero laps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Unconditional multiplication of the lap count by an endless duration.
- confidence: sure

## The fake timeline is missing its required checkpoint method
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:52 (fakeHandle)
- scenario: A test takes a checkpoint on the returned TimelineHandle before previewing a seek. Calling fakeHandle().checkpoint() typechecks but throws because the result assertion supplies a method the object never defines.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Type assertion hides an incomplete handle implementation.
- confidence: sure

## Canceling a timeline mid-scrub can separate its playhead from the committed pose
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:79 (useTimelinePlayback)
- scenario: Drag a paused timeline from 0 to 500 ms and have the host cancel the handle with its default commit behavior while the pointer remains down. The pose sampled at 500 ms is committed. The resulting disabled state cancels the slider edit and sends a rollback seek to 0. A canceled handle still updates its time on seek, but skips resampling, so the disabled transport reads 0 over the pose at 500 ms.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The scrub callback still seeks a canceled handle during hold rollback.
- confidence: sure

## The full transport overflows a narrow panel
- where: packages/ui/src/components/Transport/Transport.module.css:1 (.transport)
- scenario: Put the standard transport with reverse and scrubbing in a 260px-wide inspector column. Three minimum-width buttons, the Rate label and 88px slider, a scrub bar with an 80px minimum, the readouts, padding, and gaps exceed the available width. The single flex row spills out of the panel and can clip controls when the panel clips its contents.
- evidence: read
- severity: low
- fix:
- size: design
- cause: The row has no wrapping or narrow layout once its children reach their minimum sizes.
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
