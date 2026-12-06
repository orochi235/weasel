## Replacing the detent list during a drag can throw on release

- where: packages/ui/src/components/Slider/useDetents.ts:121 (useDetents)
- scenario: Start at A in [A, B, C] and drag to C. Before releasing, let a filter replace the options with [A, B]. Release invokes the latest handler with the drag's saved index 2 and reads the value of an undefined item. The edit should resolve against valid detents or cancel when the list changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: function
- cause: old drag indices decoded against current options
- confidence: sure

## Border-only resizes leave the measured box stale

- where: packages/ui/src/components/Slider/useBoxes.ts:47 (useBoxes)
- scenario: An Along container with fixed content dimensions gains a thicker border when its class changes. Its offset dimensions grow, but the default content-box observer does not report the resize and the layout effect skips measuring because the element identity is unchanged. The shape factory keeps receiving the old dimensions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observed content box differs from measured border box
- confidence: sure

## Region drags call thumb bounds with a truncated list

- where: packages/ui/src/components/Slider/useRegionDrag.ts:33 (regionReach)
- scenario: A three-thumb slider gives the left thumb a bound based on the third thumb, e.g. `({ thumbs }) => [0, thumbs[2].value - 10]`. Rendering and dragging that thumb alone work. Starting a drag of the first inner region removes the middle thumb from the bounds context and throws. Bounds callbacks should receive the documented full list and actual index.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bounds callback context rewritten to exclude partner
- confidence: sure

## Snapping the two region endpoints independently can resize the region

- where: packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)
- scenario: On a 0–100 linear track with step 10 and a magnetic stop at 47, move the region [20, 47] right by 6 units. It becomes [30, 50], shrinking from 27 units to 20. Region translation should retain the span, including when a stop has put one endpoint off the step grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate rounding of the endpoints
- confidence: sure

## A region drag can also activate the button inside the region

- where: packages/ui/src/components/Slider/useRegionDrag.ts:83 (useRegionDrag)
- scenario: Press a wide button rendered inside a region, move far enough to drag while staying over the button, then release over that same button. The session commits the drag and leaves the browser's click on the button intact. The button should activate for a press below the drag threshold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderRegion.tsx
- size: function
- cause: drag threshold only gates movement, not click activation
- confidence: sure

## Canceling a detent drag can replace an in-between controlled value

- where: packages/ui/src/components/Slider/useDetents.ts:115 (useDetents)
- scenario: Configure detents [1, 2, 3] with a controlled value of 1.6 and write each onInput back to state. The thumb starts at 2. Drag to 3 and press Escape. The rollback decodes the starting slider index as 2, so the caller ends with 2 instead of the 1.6 the edit began with.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: index-only rollback loses the original controlled value
- confidence: sure

## Switching to read-only or disabled leaves active drags able to commit

- where: packages/ui/src/components/Slider/useSliderHold.ts:52 (useSliderHold)
- scenario: Start dragging an enabled slider, then disable it or switch it to read-only without unmounting it. The thumb gains the held attributes, but the existing document listeners still send previews and commit on release. Entering a held state should terminate the existing edit and prevent it from writing a new value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/useRegionDrag.ts
- size: function
- cause: hold only gates new element events
- confidence: sure

## A track press can commit a value that violates strict snapping

- where: packages/ui/src/components/Slider/useSliderPointer.ts:93 (useSliderPointer)
- scenario: On a 0–100 slider with strict stops [0, 25, 50, 75, 100], put a thumb with bounds [0, 40] at 25 and press the bare track near 50. The press snaps to 50, clamps it to 40, and release commits 40, which is not a stop. The press should land on the closest reachable stop or keep the thumb where it is.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts, packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: clamp applied after selecting a strict stop
- confidence: sure

## Step rounding can erase a magnetic stop directly under the pointer

- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: On a 400 px track spanning 0–100 with step 20, a magnetic stop at 49, and an 8 px snap radius, drag exactly to the mark at 49. The emitted value is 40 because sliderAt rounds first and measures proximity from the rounded position, 36 px away. The pointer is on the mark and should select 49.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: function
- cause: magnetic proximity tested after step quantization
- confidence: sure

## A region drag can move through a magnetic stop without snapping

- where: packages/ui/src/components/Slider/useRegionDrag.ts:77 (useRegionDrag)
- scenario: On a 400 px track spanning 0–100 with no quantization and a magnetic stop at 50, drag [20, 40] right by 9 units. The high thumb previews at 49 despite being 4 px from the stop, inside the default 8 px radius a single-thumb drag honors. Snapping the pair's shared shift could land the high thumb on 50 while preserving the region's span.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSpan.ts
- size: function
- cause: region placement bypasses magnetic snapping
- confidence: sure

## Shift-drag can collapse two ordered thumbs onto one value

- where: packages/ui/src/components/Slider/useThumbDrags.ts:120 (useThumbDrags)
- scenario: Use a log scale over 1–100, step 1, ordered thumbs [10, 11], and allowShiftAll. Shift-drag them left by half the track. Their scaled positions are about 1 and 1.1, and rounding independently produces [1, 1]. They should remain separated under the ordered constraint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: together snapping ignores ordered separation
- confidence: sure

## An active thumb drag can restore a thumb deleted by the caller

- where: packages/ui/src/components/Slider/useThumbDrags.ts:76 (useThumbDrags)
- scenario: Drag the second of two thumbs while the parent removes the first through a separate delete control or an incoming update. The next pointer move sends both old thumbs from the drag buffer, and release can commit that list. The drag should cancel or reconcile with the replacement list so the deleted thumb stays deleted.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: active drag retains the entire old thumb list
- confidence: sure

## Key edits during a drag can be overwritten on release

- where: packages/ui/src/components/Slider/useSliderHold.ts:53 (useSliderHold)
- scenario: On a controlled 0–100 slider with step 1, drag the focused thumb from 50 to 70 and hold the mouse down. Press ArrowRight to commit 71, then release without moving the pointer. The drag commits its saved 70, overwriting the key edit. The two edit paths should coordinate so the focused thumb cannot commit an edit over an active drag that will overwrite it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: keyboard gate ignores active pointer edits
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

<!-- done: 13 findings, files read: 9 -->
