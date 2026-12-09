## A held tooltip button loses its existing accessible description
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:53 (stillReachable)
- scenario: Give a button aria-description="Uses the current selection" and put it in a read-only scope with no reason. The clone overwrites that description with undefined, so assistive technology loses the explanation even though the held state has no replacement text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional description override
- confidence: sure

## The time readout shrinks again after a wide unsampled reading
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: For a 1000 ms clip, return "Contact with the ground" at 450 ms and "Idle" everywhere else. The visible caption widens the row at 450 ms. At 451 ms it shrinks again because the hidden sizer only receives the evenly spaced samples, even though formatTime promises the width will be retained.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: current reading omitted from width history
- confidence: sure

## Play cannot restart a timeline finished under global reverse
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:9 (rewind)
- scenario: Use the animator's global reverse with a finite timeline whose own time scale is +1. Let it finish at 0, then click Play. The handle uses the combined direction and declines to resume at 0. The transport uses only the local scale, checks for the high endpoint, and leaves the timeline stopped.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/types.ts
- size: design
- cause: rewind uses local playback direction
- confidence: sure

## Endless timelines can send a nonfinite seek from the scrub bar
- where: packages/ui/src/components/Transport/Transport.tsx:174 (Transport)
- scenario: Bind an AnimatedTransport to a timeline with an endless nested track, leaving scrubbing at its default. The position slider receives Infinity as its maximum; its linear inverse maps a positive track fraction to Infinity. Transport forwards that value to seek, which rejects nonfinite times. The control needs finite seek values even when the timeline has no end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/AnimatedTransport.tsx
- size: function
- cause: unbounded duration used as slider extent
- confidence: sure

## An input-only zoom control discards a typed percentage
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)
- scenario: Pass zoom={1} and onZoomInput={setZoom} with onZoomChange omitted, then enter 150% and commit the field. The field callback only invokes onZoomChange, so no zoom is sent and the controlled value stays at 100%. The same configuration successfully updates zoom from the slider.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: typed edits skip the preview callback
- confidence: sure

## A tooltip opened through its own prop can be disconnected from its trigger
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:155 (useTooltipState)
- scenario: Render a focusable button inside TooltipTrigger with trigger="focus" and a child Tooltip with open={true}. The tooltip renders immediately, but React Aria derives the button's aria-describedby from the outer trigger state, which is closed until keyboard focus. The visible tooltip is therefore absent from the button's accessible description while the two states disagree.
- evidence: read
- severity: low
- fix:
- size: design
- cause: overlay and trigger read different open states
- confidence: sure

## The zoom field can show a different percentage from the slider
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:82 (ZoomControl)
- scenario: Set min={0.102} and zoom={0.106}. The slider announces 11%, while NumberField snaps the controlled value to its 1% grid anchored at 0.102, then formats that as 10%. The two controls should present the same zoom.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the field snaps the controlled zoom
- confidence: sure

## A closed-select arrow press can redirect a later autofill to the wrong option
- where: packages/ui/src/components/heldItem.ts:116 (useHeldPick)
- scenario: In a named Select with Red, disabled Green, and Blue, press ArrowLeft while Red is selected, then let browser autofill select Green through React Aria's hidden native select. The hidden select includes Green as an enabled option. The old arrow key is still recorded, so the attempt to pick Green is redirected to Blue instead of being rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale keyboard origin survives the event
- confidence: sure

## Play at the endpoint can reset a zero-rate timeline without starting it
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:66 (useTimelinePlayback)
- scenario: Seek a one-shot timeline to its end and hold its time scale at 0. Click Play. Resume leaves the scale at 0, so advancing stays false, but the fallback seeks to 0 and shows Play again. An attempt to play should not reset the playhead while the timeline still cannot advance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-advancing state treated as a replayable endpoint
- confidence: sure

## The timeline fixture reports movement after looping is enabled on a retired handle
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:40 (fakeHandle)
- scenario: Use the fake to model an unpaused one-shot that has finished at duration, then call setLoop(true). The fake flips advancing to true from the new loop value alone. A real timeline remains off the animator's table until a rearming operation, so tests using the fake's default advancing behavior miss this state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture omits timeline retirement
- confidence: sure

## Disabling a tooltip trigger can leave its keyboard-opened tooltip visible
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:68 (TooltipTrigger)
- scenario: Tab to a tooltip trigger with the pointer elsewhere, then toggle isDisabled while the button retains focus. The wrapper forwards isDisabled, which disables React Aria's focus and hover handling, but leaves its open state alone. The focus-opened tooltip remains visible even though the trigger has been disabled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disable flag gates input without closing state
- confidence: likely

## Negative time is announced with an English sign in other locales
- where: packages/ui/src/components/Transport/timeText.ts:15 (secondsText)
- scenario: Use locale fr-FR, absolute time, and a playhead at -1500 ms in a pre-roll span. The scrubber gets aria-valuetext="minus 1,50 seconde" because spokenSign substitutes the English word after the localized unit has been formatted. The sign should be spoken in French along with the number and unit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded English spoken sign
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

<!-- done: 12 findings, files read: 23 -->
