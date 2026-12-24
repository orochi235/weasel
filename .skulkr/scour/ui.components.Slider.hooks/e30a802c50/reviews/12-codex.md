## A detent draft changes meaning when its item is replaced mid-drag

- where: packages/ui/src/components/Slider/useDetents.ts:108 (useDetents)
- scenario: A commit-only picker starts at "low" with items ["low", "medium", "high"]. Drag to "medium", then replace the middle option with "auto" while the pointer is down. The draft retains "medium", but the visible and spoken selection switches to "auto". Releasing at the same position commits "auto", a value the drag never previewed. Resolve the draft by item identity or cancel when the selected item disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useDetents.ts
- size: function
- cause: live item lookup by a draft index from the previous list
- confidence: sure

## Equal detent values cannot both be selected in a controlled slider

- where: packages/ui/src/components/Slider/useDetents.ts:58 (detentIndex)
- scenario: Two preset items have the same numeric value and different labels. Selecting the second reports its index, but a caller that writes back the reported value immediately displays and speaks the first label. The input should require distinct values or let the caller identify which preset is selected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useDetents.ts
- size: design
- cause: index selection exposed through a value-only controlled prop
- confidence: sure

## A display-only slider takes presses and opens edits

- where: packages/ui/src/components/Slider/useSliderEdits.ts:17 (useSliderEdits)
- scenario: Render a controlled slider with a thumb at 50 and no onInput or onChange, then press the track at 75 or drag the thumb. The slider captures the press and shows a draft until release because the edit only checks the hold state. The edit callback conventions say a press without edit callbacks should do nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderInput.ts, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: absence of edit callbacks does not reach the edit and press gates
- confidence: sure

## Home and End can commit values outside a strict slider's detents

- where: packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)
- scenario: Give a strict slider min 0, max 100, and stops at 25, 50, and 75. From 50, Home commits 0 and End commits 100, while a pointer at either end lands on 25 or 75. The same mismatch affects bounds between stops, since the keyboard path clamps to the bound and receives no strict policy.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbKeys.ts, packages/ui-input/src/slider.ts
- size: function
- cause: keyboard routing drops strict snap
- confidence: sure

## A context menu from a control inside a custom thumb can delete the thumb

- where: packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)
- scenario: A removable slider thumb renders a nested control that handles its own context menu with preventDefault. Right-click the nested control. Its event bubbles and the slider calls onRemoveThumb anyway, removing the thumb if the callback accepts. The slider should respect the menu's existing owner.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useSliderInput.ts
- size: line
- cause: context menu handler ignores prior event handling
- confidence: sure

## Alt still lands on a magnetic stop when its value is exact

- where: packages/ui/src/components/Slider/useSpan.ts:55 (useScale)
- scenario: With a 0–100 slider, step 10, and a magnetic stop at 25, hold Alt while dragging a thumb through the point for exactly 25. The slider reports 25 at that point because sliderAt's exact-stop shortcut runs even for free drags. With magnetic snapping bypassed, the step grid should give 30.
- evidence: read
- severity: low
- fix: packages/ui-input/src/slider.ts
- size: line
- cause: exact-stop shortcut ignores the magnetic bypass
- confidence: sure

## A border-only resize leaves slider layout measurements stale

- where: packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)
- scenario: Apply a CSS border-width transition to a stop label while keeping its content box fixed. SliderStopLabels measures offsetHeight to reserve room for the labels, but the watcher sees only content-box changes. After the initial observation, the thicker border can extend beyond the reserved space until another render or resize reruns the measurement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/useResizeWatch.ts
- size: line
- cause: content-box observation for border-box measurements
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

<!-- done: 7 findings, files read: 8 -->
