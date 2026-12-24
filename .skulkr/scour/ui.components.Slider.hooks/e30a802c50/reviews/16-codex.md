## A slider painter's CSS position runs backward in RTL
- where: packages/ui/src/components/Slider/useSliderGeometry.ts:52 (trackCtxOf)
- scenario: In a straight RTL slider, a renderTrack painter puts a marker at left: ctx.fractionToPosition(ctx.valueToFraction(min)). The marker lands at the left inset while the minimum thumb and ctx.shape.at(0) are at the right inset. Both position helpers should locate the same point in the painted layer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/paintGradientTrack.tsx
- size: function
- cause: direction is applied to the run only
- confidence: sure

## Detent edits can commit a replacement option the user never previewed
- where: packages/ui/src/components/Slider/useDetents.ts:144 (useDetents)
- scenario: With items A, B, C and value A, drag to C so onInput reports C. Replace C with D at the same index during the drag, then release at the same pointer location. The child edit still holds index 2 and has no new numeric input to send, so onChange resolves that same index against the new array and commits D. The edit should keep the option it previewed if still available or cancel when it disappears.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: active edits identify options by mutable array position
- confidence: sure

## A nested slider's context menu can remove an outer slider thumb too
- where: packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)
- scenario: A custom thumb renderer contains a second Slider and both sliders supply onRemoveThumb. Right-click an inner thumb while neither slider has an active edit. The inner handler consumes the menu with preventDefault and removes its thumb, but the event bubbles and the outer handler removes its own thumb as well. One context-menu action should reach only the slider whose thumb received it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal handler ignores context-menu ownership
- confidence: sure

## The pointer cannot select an upper endpoint that rounds to the previous step
- where: packages/ui/src/components/Slider/useSpan.ts:55 (useScale)
- scenario: Give a slider min=0, max=100 and step=30, with no stops or endless end. Clicking or dragging to the far end maps to 100, rounds down to 90, and clamps to 90 even as the pointer travels beyond the rail. End can select 100. The thumb should be able to reach the advertised endpoint by pointer as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint is quantized before clamping
- confidence: sure

## Readouts miss a change to their outer size when their content box stays fixed
- where: packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)
- scenario: A below-thumb custom readout renders a child that toggles an expanded state without rerendering the slider. A stylesheet selects the positioned readout wrapper with :has(), gives it a fixed content width, and adds padding in the expanded state. ReadoutsBelow computes overlap and row height with offsetWidth and offsetHeight, but no observed content box changes, so the readouts can overlap or overflow the reserved row until another resize or slider render. The observer should track the boxes used for layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observer watches content boxes while callers measure border boxes
- confidence: sure

## Fractional rail widths move the measured endpoint away from the drawn endpoint
- where: packages/ui/src/components/Slider/useBoxes.ts:16 (layoutBox)
- scenario: A responsive layout gives a straight slider a rail 99.6 CSS px wide. The browser places the high thumb at 99.6 CSS px, but lineGeometry maps the SVG-local pointer coordinates using offsetWidth, which rounds to 100. A press at the drawn high endpoint reads fraction 0.996 on a continuous slider, and trackCtxOf also builds the painter's run from rounded box widths. The pointer, paint run and thumb should use the same untransformed fractional geometry.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/sliderGeometry.ts, packages/ui/src/components/Slider/useSliderGeometry.ts
- size: function
- cause: integer layout metrics mixed with fractional CSS positions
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

<!-- done: 6 findings, files read: 8 -->
