## A drag can commit a detent that replaced the one it previewed
- where: packages/ui/src/components/Slider/useDetents.ts:144 (useDetents)
- scenario: Start with items ['low', 'medium', 'high'] and drag from 'low' to 'high'. Replace the options with ['low', 'medium', 'auto'] before releasing without further movement. The pending slider value is still index 2. The release commits 'auto' even though the edit previewed 'high'. Replacing the selected item should invalidate the pending choice.
- evidence: read
- severity: medium
- size: function
- cause: pending detent decoded by current index alone
- confidence: sure

## Selecting a repeated detent value moves the thumb back to its first occurrence
- where: packages/ui/src/components/Slider/useDetents.ts:58 (detentIndex)
- scenario: Give the slider numeric presets [1, 2, 1] with distinct labels for the two occurrences of 1. Starting at 2, press End. The callback reports value 1 at index 2. A caller using the documented value-only controlled pattern stores 1, and the thumb jumps to index 0 and announces that occurrence's label. The API needs to preserve the selected detent identity or require unique values.
- evidence: read
- severity: low
- size: design
- cause: repeated values share one controlled selection identity
- confidence: sure

## A nested thumb's context menu can remove its enclosing thumb too
- where: packages/ui/src/components/Slider/useSliderInput.ts:47 (useSliderInput)
- scenario: Render a small Slider in a custom thumb's shape.render and let both sliders accept removal. Right-click the inner thumb. The inner handler prevents the native menu and removes its thumb, then the bubbled event reaches the outer handler and removes the enclosing thumb too. The context-menu removal should belong to the thumb whose menu was invoked.
- evidence: read
- severity: medium
- size: function
- cause: handled context menu continues bubbling into another removal handler
- confidence: sure

## A synthetic infinity stop can turn one finite stop into an even-spaced range
- where: packages/ui/src/components/Slider/useSpan.ts:15 (useSpan)
- scenario: Set min=0, max=100, stops=[50], spacing="even", endless="max", and thumbs=[{value: 0}]. The outer Slider correctly falls back to linear with one finite stop. SliderBody sees the added infinity stop and activates even spacing, moving the effective minimum to 50. The thumb at 0 draws at the same place as 50, and normal pointer and keyboard edits cannot reach the lower part of the requested range. The synthetic stop should extend the linear track without changing its spacing mode.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: line
- cause: spacing recalculated from stops after adding the synthetic endpoint
- confidence: sure

## A pointer on the finite maximum can select the previous step
- where: packages/ui/src/components/Slider/useSpan.ts:53 (useScale)
- scenario: Use min=0, max=100, step=30, endless="max", with no stops. On a 260px rail the finite maximum is at x=200. Pressing there inverts to 100 but skips the endless-end branch because that branch requires a fraction strictly past the maximum. The grid rounds to 90. Pressing at x=201 yields 100. The point that represents 100 should select 100.
- evidence: read
- severity: low
- size: line
- cause: exact finite endpoint excluded from endpoint selection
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
