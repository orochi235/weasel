## An unrelated tooltip turns off document-level Escape propagation stops
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:78 (useEscapePassesThrough)
- scenario: Hover a toolbar button until its tooltip opens while focus remains in an editor whose document-capture Escape handler closes a transient mode and stops propagation. The tooltip rewrites the event so the editor's document handler can no longer prevent that Escape from reaching downstream handlers. The same rewrite also defeats a concurrently open help tooltip's keepEscape behavior.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global event rewrite cannot identify the handler making the stop
- confidence: sure

## Held buttons still execute capture-phase press handlers
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:43 (stillReachable)
- scenario: Give a button a disabled reason and an onClickCapture that runs its action. Pointer and keyboard clicks still run the capture handler before onClick can prevent the default, despite the held button's promise to ignore presses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: press handler removal covers only bubbling handlers
- confidence: sure

## Enabling Loop after playback finishes leaves the transport stuck on Pause
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:11 (isAdvancing)
- scenario: Let an unpaused timeline finish its only pass, then turn on Loop. TimelineHandle.setLoop changes policy without restarting the retired entry. The transport treats the loop policy as proof of movement, shows Pause and requests frames indefinitely despite the stationary playhead. It should still offer Play so the user can restart.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/types.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: loop policy substitutes for actual playback status
- confidence: sure

## A zero-rate timeline reports that it is playing and redraws every frame
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:8 (isAdvancing)
- scenario: Seek partway through a running timeline and set its time scale to zero. Its playhead stays put, yet the UI says Pause and perpetually requests animation frames. The advancing check needs to account for the zero rate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: movement predicate ignores a zero rate
- confidence: sure

## The transport mistakes the start of a later lap for the end of reverse playback
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (isAdvancing)
- scenario: On a looping timeline, seek past the first lap, seek to zero within the current lap, then reverse. The animator can continue back into the preceding lap because its lap index is above zero. The transport briefly shows Play and can stop refreshing if its pending frame samples that boundary. A Play action at that position also seeks to the end of the current lap unnecessarily.
- evidence: read
- severity: low
- fix: packages/animator/src/timeline/types.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: local time loses the lap index
- confidence: sure

## Zoom edits throw when the optional commit callback is absent
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:56 (ZoomControl)
- scenario: Render ZoomControl with zoom and onZoomInput only, as the props and edit protocol permit. Releasing a slider edit calls undefined. Committing a finite percentage in the number field reaches the same error at line 74.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional callback invoked unconditionally on both commit paths
- confidence: sure

## A custom time format can make the transport resize as it plays
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: Use formatTime to show “Start”, “End”, and a longer string such as “Playing 5.00 of 12.00 seconds” between the endpoints. In a content-sized transport the hidden sizer only reserves room for the short endpoint strings, so the row changes width on leaving the start and on reaching the end.
- evidence: read
- severity: low
- fix:
- size: design
- cause: endpoint samples cannot bound a custom formatter's width
- confidence: sure

## The Zoom slider announces log coordinates instead of the current percentage
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)
- scenario: At actual size the number field shows 100%, but a screen reader focusing the slider gets “Zoom” with a numeric value of 0. At 50% it gets -1. Providing a localized percentage as value text would communicate the same zoom as the field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track coordinate is exposed as the accessible value
- confidence: sure

## The Zoom slider's arrows can move it opposite the direction pressed
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:53 (ZoomControl)
- scenario: With the default range, type 600% and then press Right on the slider. The last octave detent is 400%, so the slider's stop-stepping code returns 400% when it finds no higher stop. Right should move toward 800% or leave the value alone. Left below the lowest octave has the mirror failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: octave stops exclude the selectable endpoints
- confidence: sure

## A held ref removes an accessible description it never installed
- where: packages/ui/src/components/heldItem.ts:37 (useHeldAriaRef)
- scenario: Attach the hook with held=true and no reason to a row with an existing aria-description, then toggle held to false while keeping that description prop unchanged. Teardown unconditionally deletes the description, and React sees no prop change to restore it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attribute cleanup ignores ownership and prior values
- confidence: sure

## Transport story controls cannot update playback state
- where: packages/ui/src/components/Transport/Transport.stories.tsx:22 (Harness)
- scenario: Open Full in Forge and change the playing control from false to true, or enter a different playhead. The updated args reach Harness, but useState uses those args only on mount and the saved values overwrite the incoming props. The preview keeps the previous button and playhead state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interactive story state shadows live args
- confidence: sure

## The Zoom story ignores edits to its zoom control
- where: packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx:17 (Default.render)
- scenario: In Forge, change the Default story's zoom arg from 1 to 2. The story keeps rendering the old slider position and percentage because the zoom prop always comes from local state seeded at mount. WideRange reuses the same render and has the same failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interactive story state shadows the live zoom arg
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
