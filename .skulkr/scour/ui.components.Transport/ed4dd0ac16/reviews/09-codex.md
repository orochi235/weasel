## A custom time reading can widen the transport again each time it returns
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: A formatter appends a long cue name only while the playhead is between 4.2 and 4.4 seconds in a 12-second timeline. None of the sizing samples hits that cue. The row widens at 4.3 seconds, shrinks when playback leaves the cue, and widens again on a second pass. The public formatter contract says the width gained on the first visit stays while mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: the live reading is excluded from the width history
- confidence: sure

## A tooltip trigger can keep a controlled tooltip open after it becomes disabled
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:72 (TooltipTrigger)
- scenario: Render a trigger with `open={true}` and then set `isDisabled` while the parent continues to control `open`. The helper requests a close but the controlled state stays true and the bubble remains. The component explicitly handles disabling an already open tooltip, and its disabled state should suppress the bubble as it does for an uncontrolled trigger.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: closing a controlled trigger relies entirely on its owner honoring the request
- confidence: sure

## A canceled timeline can still be sought by a scrub already in progress
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:78 (useTimelinePlayback)
- scenario: Drag Position away from its starting value and then cancel the timeline from the host while the pointer is down. Disabling the slider cancels its edit and sends the original value through onInput. The transport forwards that value to handle.seek, which updates the canceled handle's time even though it no longer samples tracks. The disabled transport should leave the canceled handle at the point where it was canceled.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: seek callback does not check live cancellation state
- confidence: sure

## An endless fixture timeline turns a finite seek into NaN
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)
- scenario: Use the existing endless fixture pattern, fakeHandle({ duration: () => Infinity }), then seek to 500. The fake subtracts zero times Infinity and stores NaN. The real timeline lands at 500 because its landing helper bypasses the lap subtraction when there are no laps.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: zero-lap seek still multiplies by the duration
- confidence: sure

## The fake handle reports a different loop policy after its final repeat is spent
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:48 (fakeHandle)
- scenario: On a 1000 ms timeline, setLoop(2) and seek to 1500. Both handles land halfway through the final pass, but the fixture returns 1 from loop() and the real handle returns false. Tests using the fake can accept the wrong value when checking the loop readback. The same discrepancy begins immediately if setLoop(1) is called.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the fixture exposes a raw pass count where the live handle normalizes its policy
- confidence: sure

## A commit-only zoom slider announces the old zoom during a drag
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:71 (ZoomControl)
- scenario: Supply onZoomChange alone, which ZoomControl explicitly supports, and drag from 100% to 200%. Slider's local draft updates the thumb position and aria-valuenow, but it copies the initial valueText along with the thumb. The accessible value text still says 100% until release. It should describe the position shown during the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx, packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/types.ts
- size: design
- cause: accessible text is computed from the committed prop and stored on the thumb
- confidence: sure

## Held transport sliders lose the explanation that the buttons announce
- where: packages/ui/src/components/Transport/Transport.tsx:126 (Transport)
- scenario: Render a transport with onSeek, readOnly, and readOnlyReason="This clip is locked". Keyboard focus on Loop gets the reason through aria-describedby. Focus on Rate or Position encounters a read-only slider without that description. The parent scope suppresses the children's duplicate reason text, but the transport shares its existing description ID only with the buttons.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/TransportRate.tsx
- size: function
- cause: the parent description ID is missing from the nested sliders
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

<!-- done: 7 findings, files read: 23 -->
