## A tooltip can open independently while its trigger still considers it closed
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:155 (useTooltipState)
- scenario: Render a focusable trigger inside `TooltipTrigger` with a child `<Tooltip open>Help</Tooltip>`, then focus the button without hovering. The bubble is already visible, but its trigger's state is still closed until the trigger opens it. The trigger's description and Escape handling follow its own state, so the visible tooltip can be undescribed and Escape can fail to request its dismissal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent visibility and trigger state
- confidence: sure

## Held buttons still run touch press handlers
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (PRESSES)
- scenario: A native kit Button binds an action to `onTouchEnd` and becomes disabled with a reason. On a touchscreen it remains natively enabled for the tooltip. A tap still runs the touch action before the later click is refused. The same applies to touch-start and capture handlers. Held buttons should ignore these presses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch handlers omitted from held-button suppression
- confidence: sure

## Endless timelines render a scrub bar that cannot seek to a finite position
- where: packages/ui/src/components/Transport/Transport.tsx:174 (Transport)
- scenario: Bind an AnimatedTransport with its default scrub bar to a valid timeline with duration Infinity. The slider's linear domain is [0, Infinity]. Every finite playhead maps to the left edge, and an interior pointer location maps back to Infinity. The seek callback can then pass Infinity to TimelineHandle.seek, which rejects nonfinite input. An endless timeline needs a finite scrub window or an omitted scrub bar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/AnimatedTransport.tsx, packages/ui/src/components/Transport/useTimelinePlayback.ts
- size: function
- cause: nonfinite duration used as a slider endpoint
- confidence: sure

## Play at the start cannot restart a timeline whose animator runs backward
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:9 (rewind)
- scenario: Set the animator's time scale to -1, leave the timeline's own scale at +1, and let the timeline run down to 0. The handle determines its effective direction from both signs and stops. The transport displays Reverse as off and clicking Play tests only the forward endpoint, so it never seeks to the duration and playback stays stopped. The displayed direction and restart endpoint should follow the effective direction.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/types.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: local rate sign substituted for effective playback direction
- confidence: sure

## Changing direction at zero speed loses the requested reverse setting
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:71 (useTimelinePlayback)
- scenario: A caller holds a handle at rate 0 and the user clicks Reverse, then chooses 1x. Reverse writes -0, but both the switch and the rate handler test whether the rate is less than zero. Reverse stays off and choosing 1x starts forward. Direction should be retained until a nonzero rate is chosen, or the switch should be unavailable while it cannot change direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: signed zero cannot represent direction through a less-than comparison
- confidence: sure

## The readout forgets an unusually wide reading as soon as the playhead leaves it
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: Give a 10-second span a formatter that adds a long marker label only when the playhead is at 4.2 seconds. That instant falls between the sampled positions. Seeking to it widens the time cell, then seeking away immediately shrinks it again and shifts the scrub bar, despite the documented sizing behavior. Only sampled readings reach the sizer, and its bounded history can also evict the widest sampled reading after enough changes to duration or format.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: design
- cause: sampled strings tracked instead of the widest rendered reading
- confidence: sure

## A negative preroll inserts an English sign into localized speech
- where: packages/ui/src/components/Transport/timeText.ts:15 (secondsText)
- scenario: In a French-language transport, the spoken position for -500 ms is `minus 0,50 seconde`. The number and unit follow the locale, but spokenSign inserts the English word where the French locale needs `moins` or a readable numeric sign.
- evidence: read
- severity: low
- fix:
- size: function
- cause: locale-independent spoken minus substitution
- confidence: sure

## The timeline fixture reports an ended handle as advancing after looping is enabled
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:40 (fakeHandle)
- scenario: Start an unpaused test handle at its duration on its last pass, then call setLoop(true). The fake reports advancing immediately even though a real handle retired at its end stays stopped until rewound. In the reverse direction the fake also always stops at zero, including at the start of a later lap where the real handle can resume into the previous lap.
- evidence: read
- severity: low
- fix:
- size: design
- cause: endpoint checks omit retirement and prior laps
- confidence: sure

## ZoomControl drops typed edits for callers using only onZoomInput
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)
- scenario: A caller passes only onZoomInput and writes each received value back to zoom. The slider can change the zoom, but typing 150% and pressing Enter only calls the absent onZoomChange handler, so the controlled zoom stays at its old value. The input-only configuration should work for the percentage field too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: typed edits only forward to the commit callback
- confidence: sure

## ZoomControl cannot notify a caller when a zoom drag is canceled
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:11 (ZoomControlProps)
- scenario: A consumer opens a transaction on the first onZoomInput and closes it on onZoomChange. If the user presses Escape after changing the slider, the slider can restore the preview, but ZoomControl exposes no cancellation callback. The consumer receives no signal to close the transaction. The repository's edit protocol gives the caller a cancellation callback for this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slider cancellation omitted from the wrapper API
- confidence: sure

## A palette entry named tint overrides a numeric component tint
- where: packages/ui/src/components/appearance.ts:46 (useAppearance)
- scenario: Give a theme provider a palette containing a color named tint, with a different first entry in the theme tint list, then render a button with tint={0}. The numeric prop becomes a generic color ref named tint, which resolves against the palette first. The button gets the palette color where the prop promises the first color from the theme tint list.
- evidence: read
- severity: low
- fix: packages/theme/src/colorSource.ts, packages/theme/src/react.tsx
- size: function
- cause: numeric tint and ordinary palette references share a lookup name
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

<!-- done: 11 findings, files read: 23 -->
