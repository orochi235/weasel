## An open tooltip can bypass another overlay's Escape handler
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:79 (useEscapePassesThrough)
- scenario: Hover a tooltip trigger while focus remains in an editor and press Escape while a dialog has a document capture listener that stops propagation → the tooltip's window listener disables that dialog listener's stop too, allowing the editor to receive a key the dialog consumed. The exemption should apply only to tooltip dismissal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document-wide interception of stopPropagation
- confidence: sure

## A tooltip mutates the portal container during render
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:179 (TooltipOverlay)
- scenario: Render a closed tooltip with a positioned portal container in a concurrent update that is abandoned → the container still gains a frame because the memo appends it before the open check and before React commits. Abandoned renders should leave the DOM alone.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/overlayFrame.ts
- size: function
- cause: DOM append in render-phase memo
- confidence: sure

## A held button can still run its capture-phase press handler
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:48 (stillReachable)
- scenario: Supply a button with an onClickCapture action and disable it with a reason → the clone stays natively enabled and the action runs before the replacement onClick prevents default. Held buttons should ignore that press, just as they ignore a bubble-phase onClick.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture handlers survive the clone
- confidence: sure

## Enabling loop after playback ends makes Play turn into Pause without restarting
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:11 (isAdvancing)
- scenario: Let an unpaused one-pass timeline end, then enable Loop → setLoop changes the policy without reviving the retired timeline, but the transport shows Pause and continually requests frames for the stationary handle. The transport should still offer Play so the user can restart it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: loop policy used as a proxy for active playback
- confidence: sure

## A zero-rate timeline shows Pause and keeps polling
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:8 (isAdvancing)
- scenario: Set an unpaused handle at mid-timeline to a time scale of 0 → its clock remains still while the UI reports that it is advancing and keeps requesting animation frames. A stationary clock should stop the playhead poll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: advancing check omits zero scale
- confidence: sure

## Reversing at the start of a later lap falsely reports a stopped timeline
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (isAdvancing)
- scenario: On a 1000 ms looping handle, seek to 1001 ms and then to 0 ms, leaving it at the beginning of lap two, then set negative speed → the animator can play into the previous lap, but the transport reports Play and skips its initial frame request because the lap-local time is zero. Pressing Play at that point also seeks to the end of the current lap.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/types.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: lap-local position treated as the playback boundary
- confidence: sure

## A scrub started on one handle keeps seeking after the handle is replaced
- where: packages/ui/src/components/Transport/AnimatedTransport.tsx:17 (AnimatedTransport)
- scenario: Start dragging the scrubber on timeline A, replace the handle prop with timeline B, then move or cancel the drag → Slider retains A's captured drag bounds and starting value but calls the latest onSeek, changing B using A's gesture. Changing handles should end the old scrub without applying it to B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: in-flight slider session survives a handle swap
- confidence: sure

## A paused transport can miss a handle update before subscriptions attach
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:20 (useTimelinePlayback)
- scenario: Mount with a paused handle at zero while a parent layout effect seeks it to 500 ms → the seek occurs before the playback subscription exists. The passive frame effect sees a paused handle and requests nothing, leaving the initial position displayed until another event or render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: passive subscriptions do not reconcile the initial snapshot
- confidence: sure

## Transport story controls can change args without changing the displayed playback state
- where: packages/ui/src/components/Transport/Transport.stories.tsx:22 (Harness)
- scenario: Change playhead, rate or playing in the Full story's controls after mounting → the spread args are overwritten by state seeded on the first render and the transport keeps the old values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uncontrolled story state masks subsequent args
- confidence: sure

## The zoom slider exposes logarithms as the zoom value to assistive technology
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)
- scenario: Focus the slider at actual size → it exposes the internal track value 0 without aria-valuetext, while the adjacent field shows 100%. At 50% it exposes -1. The slider should communicate the selected zoom as a percentage.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: internal track coordinate used as the accessible value
- confidence: sure

## The ZoomControl story ignores later zoom arg changes
- where: packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx:17 (Default.render)
- scenario: Change the ZoomControl story's zoom arg after mount → the explicit zoom prop still comes from the state initialized with the original arg, so the field and slider keep the previous zoom.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uncontrolled story state masks subsequent args
- confidence: sure

## Releasing an item can erase its existing accessible description
- where: packages/ui/src/components/heldItem.ts:37 (useHeldAriaRef)
- scenario: Attach the held ref without a reason to a row that already has aria-description, then release it while keeping that description prop unchanged → cleanup removes the original description even though the hook never wrote it, and React has no prop change to restore it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional description cleanup
- confidence: sure

## Play remains actionable after its handle has been canceled
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:44 (useTimelinePlayback)
- scenario: Cancel the displayed handle at its end and press Play → the callback seeks to zero and requests a frame even though the canceled handle cannot be revived. The playhead jumps without playing, and subsequent Play presses still cannot start it. Play should be unavailable once the handle is canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: design
- cause: play action ignores irreversible cancellation
- confidence: sure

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

<!-- done: 13 findings, files read: 23 -->
