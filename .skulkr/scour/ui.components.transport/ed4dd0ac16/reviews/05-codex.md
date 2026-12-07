## A rect-anchored tooltip throws during server rendering
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:120 (Tooltip)
- scenario: Server-render a tooltip with a known anchor rectangle and open={false} → Tooltip still renders RectAnchor, which reads document.body and creates a portal during render. The server should be able to render the closed tooltip and leave anchor mounting to the client.
- evidence: read
- severity: medium
- fix: packages/ui/src/overlays/rectAnchor.tsx
- size: function
- cause: unconditional render of a browser-only portal
- confidence: sure

## A held button still runs its capture-phase press handler
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:43 (stillReachable)
- scenario: Give ButtonTooltip a disabled reason and a child button whose onClickCapture performs an action → the child becomes a natively enabled button and the capture handler still runs, before the replacement onClick can prevent the default. The held button should ignore the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only bubble-phase press handlers are removed
- confidence: sure

## An unrelated tooltip description prevents Escape from reaching the focused control
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:62 (focusOnTrigger)
- scenario: Focus an editor with aria-describedby pointing to its own persistent role="tooltip" help, hover a different kit tooltip, then press Escape → the unrelated description is taken as evidence that the editor triggered the open tooltip. React Aria's document-level stop remains in effect so the editor misses Escape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: described element is checked without matching the active tooltip
- confidence: sure

## Dragging away from an off-list playback rate changes the meaning of detent indices mid-drag
- where: packages/ui/src/components/Transport/Transport.tsx:132 (Transport)
- scenario: Render a controlled transport with rates [0.5, 1, 2] and current rate 0.75. Drag toward 1, accepting the live callback → once the rate reaches 1, the 0.75 detent disappears. The active drag still generates indices in the original four-stop range while the latest callback reads the three-stop array. Index 2 can select 2 instead of 1, and index 3 can throw on items[3].value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detent list rebuilt during a live drag
- confidence: sure

## A stopped timeline appears to be playing after looping is enabled
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:8 (isAdvancing)
- scenario: Let an unpaused non-looping timeline finish, then enable Loop in AnimatedTransport → setLoop changes only policy and leaves the timeline parked, but the transport shows Pause and requests frames indefinitely. Play should remain available to rewind and restart it.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/types.ts
- size: design
- cause: remaining laps mistaken for an active timeline entry
- confidence: sure

## A zero-rate timeline keeps the transport frame loop running
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:8 (isAdvancing)
- scenario: Call setTimeScale(0) on an unpaused timeline midway through playback → the playhead freezes as documented, but AnimatedTransport still shows Pause and refreshes on every visible frame. The stationary playhead needs no per-frame updates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no check for a zero playback rate
- confidence: sure

## Reverse playback at a later lap's zero seam is treated as finished
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (isAdvancing)
- scenario: After a loop crosses into its second lap, seek to 0 and set a negative rate while unpaused → the timeline can run backward into its first lap, but the transport reports Play at the seam. With the transport frame loop idle, it can keep displaying zero while the animator is moving.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/types.ts
- size: design
- cause: within-lap zero mistaken for the timeline's initial boundary
- confidence: sure

## A canceled timeline still presents working-looking playback controls
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:38 (useTimelinePlayback)
- scenario: Cancel the handle from another control while AnimatedTransport stays mounted → Play remains enabled but can never resume the canceled timeline. Dragging the still-enabled scrubber can change the displayed playhead because seek updates the position, while the canceled timeline skips sampling and leaves the animated output frozen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation affects the playing indicator only
- confidence: sure

## The scrubber's spoken time mixes localized numbers with English units
- where: packages/ui/src/components/Transport/timeText.ts:11 (secondsText)
- scenario: Use Transport in a French field locale and focus the scrubber at 1500 ms → its accessible value is "1,50 seconds". The unit should be formatted for the same locale as the number.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded spoken unit
- confidence: sure

## The zoom slider announces logarithms instead of percentages
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)
- scenario: Tab to the slider at 100% zoom → its accessible value is 0, and at 50% it is -1. The adjacent field displays percentages, while the slider provides no aria-valuetext to translate its internal track coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: log-space thumb value exposed to assistive technology
- confidence: sure

## The zoom slider and percentage field disagree when bounds change
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:65 (ZoomControl)
- scenario: Start at 400% and lower max to 2 while the controlled zoom is still 4 → the slider moves to its 200% endpoint but the controlled number field still displays 400%. Both controls should represent the same effective zoom.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent clamping of a shared value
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
<!-- done: 11 findings, files read: 23 -->
