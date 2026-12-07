## An open tooltip can strip Escape handling from other document listeners
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:79 (useEscapePassesThrough)
- scenario: Focus a text field inside a dismissible overlay while a tooltip describing another control is open. The window listener replaces the Escape event's stopPropagation method for every document listener, so the containing overlay's document handler also loses its ability to consume the key before it reaches the field. Only the tooltip's own interception should be bypassed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/Tooltip.tsx
- size: design
- cause: event-wide override of document propagation
- confidence: sure

## Held buttons can still run capture-phase activation handlers
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:48 (stillReachable)
- scenario: A button with an onClickCapture action becomes disabled with a reason. It remains natively enabled for focus and hover, and its action still runs before the replacement onClick prevents the default. A held button should ignore that press.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/buttonTooltip.tsx
- size: function
- cause: activation handlers stripped only in the bubble phase
- confidence: sure

## Turning on Loop after playback finishes shows a stuck Pause button
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:11 (isAdvancing)
- scenario: Let an unpaused, non-looping timeline finish, then toggle Loop on. The animator has retired the entry, and setLoop changes the policy without rearming it. The hook treats the new policy as proof of motion, shows Pause, and runs its reader every frame while the playhead stays at the end. The control should show Play until the timeline is running again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/useTimelinePlayback.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: loop policy mistaken for active playback
- confidence: sure

## A zero playback rate leaves an idle frame loop running
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:8 (isAdvancing)
- scenario: Call handle.setTimeScale(0) on an unpaused timeline halfway through. Zero is a supported clock hold, but the transport shows Pause and keeps rendering every visible frame because the position is before the end. A stationary handle should not keep the transport's read loop active.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/useTimelinePlayback.ts
- size: function
- cause: advancing predicate ignores zero time scale
- confidence: sure

## Zoom slider announces logarithms instead of the selected zoom
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)
- scenario: Focus the slider at 100% zoom or select 50%. Its raw accessible values are 0 and -1 respectively, with no aria-valuetext. A screen-reader user should hear the same zoom percentage shown by the field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.tsx
- size: line
- cause: internal log2 coordinate exposed without a display value
- confidence: sure

## The rate slider can restore the wrong speed when a drag is canceled
- where: packages/ui/src/components/Transport/Transport.tsx:132 (Transport)
- scenario: Mount a controlled transport at 1.5x with the default rates. Drag to 2x and let the caller render that preview, then cancel. The 1.5x detent has disappeared, so the saved starting index now decodes as 2x through the latest onInput handler. Cancellation should restore 1.5x.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: function
- cause: detent indices remapped during an edit
- confidence: sure

## Playing an endless timeline backward from zero throws
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:52 (useTimelinePlayback)
- scenario: Supply an animator timeline with duration Infinity, hide the scrub bar, and turn Reverse on at time zero. Clicking Play calls seek(Infinity), which the timeline rejects with a RangeError. With no finite backward restart point, the transport should leave the control unavailable or handle the boundary without seeking.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Transport/useTimelinePlayback.ts
- size: function
- cause: restart assumes a finite end time
- confidence: sure

## The zoom field and slider show different values after the range narrows
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:65 (ZoomControl)
- scenario: Render at 400% and lower max to 2 while the parent still supplies zoom=4. The slider parks at its 200% end, while the controlled field receives 4 and still reads 400%. Both parts should show the same current zoom and apply the bounds consistently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ZoomControl/ZoomControl.tsx
- size: line
- cause: only the slider clamps the displayed value
- confidence: likely

## Files read

packages/ui/src/components/Tooltip/Tooltip.tsx
packages/ui/src/components/Tooltip/buttonTooltip.tsx
packages/ui/src/components/Tooltip/index.ts
packages/ui/src/components/Transport/AnimatedTransport.tsx
packages/ui/src/components/Transport/Transport.module.css
packages/ui/src/components/Transport/Transport.stories.module.css
packages/ui/src/components/Transport/Transport.stories.tsx
packages/ui/src/components/Transport/Transport.tsx
packages/ui/src/components/Transport/index.ts
packages/ui/src/components/Transport/timeText.ts
packages/ui/src/components/Transport/timelineHandle.fixtures.ts
packages/ui/src/components/Transport/useTimelinePlayback.ts
packages/ui/src/components/ZoomControl/ZoomControl.module.css
packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx
packages/ui/src/components/ZoomControl/ZoomControl.tsx
packages/ui/src/components/ZoomControl/index.ts
packages/ui/src/components/appearance.ts
packages/ui/src/components/appearanceIcons.ts
packages/ui/src/components/checker.module.css
packages/ui/src/components/heldItem.ts
packages/ui/src/components/listOption.ts
packages/ui/src/components/toggleLabel.module.css
packages/ui/src/components/toggleModifiers.ts

<!-- done: 8 findings, files read: 23 -->
