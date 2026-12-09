## Held buttons still execute touch press handlers
- where: packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (stillReachable)
- scenario: A button supplied with an onTouchStart or onTouchEnd action becomes disabled with a reason. The clone re-enables the native button and strips pointer, mouse, click and drag-start handlers, but a tap still invokes the original touch action. Held buttons should ignore presses while remaining focusable and hoverable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch events omitted from press handler list
- confidence: sure

## A NaN anchor coordinate prevents the tooltip from rendering
- where: packages/ui/src/components/Tooltip/Tooltip.tsx:101 (Tooltip)
- scenario: A tooltip tracks a rect calculated from a canvas whose measured width is temporarily zero, resulting in a NaN x coordinate. useAnchorNudge sees NaN as changed even after storing it, schedules another render every time, and React throws a too-many-re-renders error. Invalid anchor geometry should leave the tooltip unpositioned or hidden until a usable rect returns.
- evidence: read
- severity: low
- fix: packages/ui/src/overlays/rectAnchor.tsx
- size: line
- cause: render-phase update compares NaN with strict inequality
- confidence: sure

## An endless timeline gets a scrub bar with an infinite scale
- where: packages/ui/src/components/Transport/AnimatedTransport.tsx:24 (AnimatedTransport)
- scenario: Bind the default AnimatedTransport to a handle with duration Infinity. It forwards onSeek and Transport builds a linear slider from zero to Infinity, so finite positions collapse to the start and dragging cannot choose a meaningful finite time. The unbounded duration needs a finite scrubbing window or no scrub bar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: function
- cause: unbounded timeline duration passed to a finite-range control
- confidence: sure

## The time readout forgets wider values it already displayed
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: Set formatTime to return a long chapter label only at 2550 ms on a 10000 ms timeline. Seek there and then to 2551 ms. The live text grows the row and then it shrinks again because the sizer only receives sampled values and never records the displayed width. The formatTime contract says the cell never shrinks while mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: actual playhead reading omitted from retained sizing samples
- confidence: sure

## Reversing at zero rate cannot change direction
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:71 (useTimelinePlayback)
- scenario: Set a timeline's scale to 0 externally, then click Reverse and select 1x. The Reverse callback writes negative zero, which fails the less-than-zero check, so the switch stays off and the selected rate plays forward. The direction selected while stopped should carry into the next nonzero rate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction derived only from numeric sign comparison
- confidence: sure

## Typed zoom is dropped when only onZoomInput is supplied
- where: packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)
- scenario: Use ZoomControl as a controlled component with onZoomInput={setZoom}, leaving onZoomChange out as documented. Dragging changes the zoom, but typing and committing 200% emits nothing to the owner and cannot change the controlled zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: number field forwards only the optional commit callback
- confidence: sure

## Play fails to restart a timeline at the animator's backward endpoint
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (rewind)
- scenario: Set the animator's time scale to -1 and leave a finite timeline's own scale at +1. Put the timeline at 0 and click Play. The handle checks its effective direction and cannot advance from 0. The transport checks only the handle's own scale and leaves the playhead at 0, so Play does nothing instead of restarting from the far end.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/types.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: rewind uses local direction while advancement uses effective direction
- confidence: sure

## Localized negative times speak an English sign
- where: packages/ui/src/components/Transport/timeText.ts:15 (secondsText)
- scenario: Scrub to -1500 ms in a French pre-roll timeline. Intl supplies French digits, punctuation and a French unit, but spokenSign replaces the leading sign with the English word “minus”. The resulting aria-valuetext mixes languages instead of preserving the locale's sign.
- evidence: read
- severity: low
- fix:
- size: line
- cause: English sign substitution applied to localized unit text
- confidence: sure

## The timeline test handle accepts seeks the live handle would wrap
- where: packages/ui/src/components/Transport/timelineHandle.fixtures.ts:29 (fakeHandle)
- scenario: Set a two-pass loop on a 1000 ms timeline and seek to 2000 ms. The live handle lands at 1000 ms on its final pass and reports a depleted loop. The fixture reports 2000 ms and two passes left, so a control test using it observes the wrong playhead, loop state and advancing status after this seek.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture assigns raw seek time without computing a landing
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

<!-- done: 9 findings, files read: 23 -->
