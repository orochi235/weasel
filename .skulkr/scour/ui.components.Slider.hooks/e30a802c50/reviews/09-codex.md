## Changing detent options during a drag can throw or commit the wrong value
- where: packages/ui/src/components/Slider/useDetents.ts:121 (useDetents)
- scenario: Drag from detent index 0 to index 2, then rerender with only two items before releasing → the stored drag payload still contains index 2, but the current change handler dereferences items[2].value and throws. Reordering the same three items can instead commit a different value from the one previewed. The edit needs a valid detent identity across the list change or needs to cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag indexes decoded against the latest item list
- confidence: sure

## Region dragging can change the width of a stepped range
- where: packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)
- scenario: On a linear 0–100 slider with step 10 and thumbs at 20 and 94, drag the inner region left by 10 track units → the endpoints land at 10 and 80, changing the width from 74 to 70. The option describes both thumbs moving by the same track distance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: quantizing each endpoint independently
- confidence: sure

## Region dragging passes a truncated thumb list to bounds callbacks
- where: packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)
- scenario: Give the right thumb of a two-thumb slider a bounds callback that reads the left thumb through thumbs[0] and its own value through thumbs[1]. A region press removes the left thumb before invoking that callback → thumbs[1] is undefined and accessing its value throws. BoundsCtx promises the full list and the thumb's index.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: removing the partner from the public bounds context
- confidence: sure

## Track clicks can take over presses on region content
- where: packages/ui/src/components/Slider/useSliderPointer.ts:65 (useSliderPointer)
- scenario: Render a button inside a region of a one-thumb slider with the default track-click behavior and regionDrag omitted → pressing the button also moves the slider, prevents the default pointer focus and focuses the thumb. Region presses are documented as separate from track presses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: region exclusion depends on regionDrag
- confidence: sure

## A strict track press can commit a value between detents
- where: packages/ui/src/components/Slider/useSliderPointer.ts:92 (useSliderPointer), packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)
- scenario: Use strict stops [0, 25, 50, 75, 100] with a thumb at 50 bounded to [35, 65]. Press the high end and release, or drag the thumb there → snapping picks 100, then clamping emits and commits 65. The nearest reachable detent is 50.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: clamping after strict snapping
- confidence: sure

## Switching to disabled or read-only leaves existing drags able to commit
- where: packages/ui/src/components/Slider/useSliderHold.ts:52 (useSliderHold)
- scenario: Start a thumb or region drag, then set disabled or readOnly before releasing → the installed document session still sends previews and commits on release. The hold only replaces handlers for new presses and key steps.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts
- size: design
- cause: access changes bypass active sessions
- confidence: sure

## Drag-off removal uses the last move instead of the release point
- where: packages/ui/src/components/Slider/useThumbDrags.ts:93 (useThumbDrags)
- scenario: With removal enabled, the last delivered pointermove is outside the drop zone but pointerup lands back on the track → the thumb is removed anyway. A release outside after the last delivered move inside can leave a thumb that should be dropped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached drop decision ignores pointerup coordinates
- confidence: sure

## Enabling removal during a drag does not enable drag-off for that edit
- where: packages/ui/src/components/Slider/useThumbDrags.ts:77 (useThumbDrags)
- scenario: Start dragging without onRemoveThumb, then rerender with an accepting removal callback before dragging off and releasing → the latest handler exists at release, but droppedOff was never set. Right-click after the rerender can remove the same thumb.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale removal eligibility gate
- confidence: sure

## Magnetic snapping can make a finite endpoint unreachable on an endless slider
- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: Use min 0, max 100, step 1, endless="max", stops [50] and a 200px rail. Press at the finite maximum's position → the synthetic stop 101 is about 2px away and attracts the pick, so the Slider reports Infinity. The finite maximum should remain reachable, and the additional span should switch to Infinity only at its midpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic infinity stop participates in finite magnetic snapping
- confidence: sure

## Region dragging can activate the button that was dragged
- where: packages/ui/src/components/Slider/useRegionDrag.ts:82 (useRegionDrag)
- scenario: Press a button filling the inner region, drag past the threshold while staying over the button, and release on it → the region commits and the browser can also deliver the button's click. The threshold is meant to leave a click for a press that stays below it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderRegion.tsx
- size: function
- cause: no click suppression after recognizing the drag
- confidence: sure

## Detent callbacks throw when the slider removes its only thumb
- where: packages/ui/src/components/Slider/useDetents.ts:120 (useDetents)
- scenario: Spread useDetents onto a Slider with onRemoveThumb returning true, then open the thumb's context menu → removal delivers an empty thumb list, and the detent change handler reads next[0].value before checking for a consumer callback. The preview handler has the same problem when supplied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callback payload assumed to contain a selection
- confidence: sure

## Fast detent drags skip intermediate onInput values
- where: packages/ui/src/components/Slider/useDetents.ts:112 (useDetents)
- scenario: Start at index 0 of five detents and receive one pointermove at index 4 → onInput hears index 4 alone. The callback contract says it hears each detent the drag passes through once.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the sampled index is emitted
- confidence: sure

## Border-only size changes leave slider box measurements stale
- where: packages/ui/src/components/Slider/useBoxes.ts:47 (useBoxes)
- scenario: Change the border width on a measured content-box element whose content dimensions stay fixed, such as a styled thumb with explicit content width and height → offsetWidth and offsetHeight change, but the content-box ResizeObserver has no size change to report. The same-element layout effect also skips measurement, so thumb render metrics keep the old size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observing content boxes while measuring border boxes
- confidence: sure

## Moving a thumb by its edge jumps the value to the pointer
- where: packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)
- scenario: Grab a wide thumb 10px to the right of its center and move the pointer 1px to the right → the thumb moves 11px on the first preview because the movement is computed from the absolute pointer position. A direct drag should retain the grab offset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderPointer.ts
- size: function
- cause: direct thumb drag has no grab offset
- confidence: sure

## An active thumb drag can restore thumbs removed by the caller
- where: packages/ui/src/components/Slider/useThumbDrags.ts:65 (useThumbDrags)
- scenario: Drag the first of two thumbs, then remove the second via a separate UI command while the pointer is held → subsequent move, commit, or cancel sends back the old two-thumb list, so a controlled consumer applying the callback can resurrect the deleted thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: session retains an obsolete thumb list
- confidence: sure

## Files read

packages/ui/src/components/Slider/useBoxes.ts
packages/ui/src/components/Slider/useDetents.ts
packages/ui/src/components/Slider/useLatestHandlers.ts
packages/ui/src/components/Slider/useRegionDrag.ts
packages/ui/src/components/Slider/useSliderGeometry.ts
packages/ui/src/components/Slider/useSliderHold.ts
packages/ui/src/components/Slider/useSliderPointer.ts
packages/ui/src/components/Slider/useSpan.ts
packages/ui/src/components/Slider/useThumbDrags.ts

<!-- done: 15 findings, files read: 9 -->
