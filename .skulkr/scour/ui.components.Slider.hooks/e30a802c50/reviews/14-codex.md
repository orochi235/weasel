## An active detent drag can commit a different value after the items are reordered
- where: packages/ui/src/components/Slider/useDetents.ts:144 (useDetents)
- scenario: Start with items ["low", "medium", "high"] and value "low", then drag to preview "medium". While held, reorder the list to ["low", "high", "medium"] and release at the same point. The inner slider still commits index 1, which the outer callback decodes as "high", even with no pointer movement after the reorder.
- evidence: read
- severity: medium
- size: function
- cause: drag indices decoded against a different item ordering
- confidence: sure

## Resize watchers miss border-only changes to a measured element
- where: packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)
- scenario: A custom below-thumb readout changes its wrapper's border or padding through an ancestor CSS selector without a React commit. With unchanged content-box size, the observer never restaggers the row even though the wrapper's offsetWidth has grown and its readout can overlap a neighbor.
- evidence: read
- severity: low
- size: line
- cause: content-box observation for border-box measurements
- confidence: sure

## Strict sliders can land between stops through the keyboard
- where: packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)
- scenario: Set min=0, max=100, stops=[20, 50, 80], snap="strict", and start at 50. Home commits 0 and End commits 100 because the key handler gets the raw span and no strict policy. A pointer at the same ends lands on 20 or 80, as required for a thumb that must rest on a stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbKeys.ts, packages/ui-input/src/slider.ts
- size: function
- cause: strict snapping policy omitted from keyboard input
- confidence: sure

## A portal rendered by a custom thumb can trigger removal of the thumb
- where: packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)
- scenario: A custom thumb shape renders a button in a portal and the slider enables onRemoveThumb. A context-menu event on that button bubbles through the React tree to the thumb. The handler prevents the menu and asks to remove a thumb even though the native event occurred outside the slider.
- evidence: read
- severity: medium
- size: line
- cause: context-menu handler assumes React bubbling establishes DOM ownership
- confidence: sure

## A group drag can turn a finite endpoint into infinity before reaching its stop
- where: packages/ui/src/components/Slider/useSpan.ts:64 (useScale)
- scenario: Use a linear slider from 0 to 95 with step 10, an endless upper end, and allowShiftAll. Shift-drag a thumb from 90 into the finite endpoint at 95. The group drag inverts the fraction and rounds it up to 100, which Slider decodes as Infinity because it exceeds 95. An ordinary thumb drag at or just below that same position stays finite.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/thumbDragValues.ts
- size: function
- cause: group drag map omits finite bounds and special endpoint selection
- confidence: sure

## Files read

packages/ui/src/components/Slider/useBoxes.ts
packages/ui/src/components/Slider/useDetents.ts
packages/ui/src/components/Slider/useResizeWatch.ts
packages/ui/src/components/Slider/useSliderEdits.ts
packages/ui/src/components/Slider/useSliderGeometry.ts
packages/ui/src/components/Slider/useSliderHold.ts
packages/ui/src/components/Slider/useSliderInput.ts
packages/ui/src/components/Slider/useSpan.ts

<!-- done: 5 findings, files read: 8 -->
