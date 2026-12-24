## Duplicate detent values make the thumb jump back to the first occurrence
- where: packages/ui/src/components/Slider/useDetents.ts:54 (detentIndex)
- scenario: Supply three labeled items with values [1, 2, 1], start at 2, and press ArrowRight. The callback reports value 1 at index 2, but writing that value back moves the thumb to index 0 and announces its label. The API needs either an unambiguous selection identity or a restriction that rules out duplicate values.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection resolves by value while edits address indices
- confidence: sure

## Strict-slider keyboard edits can land between detents
- where: packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)
- scenario: Set min=0, max=100, stops=[20, 50, 80], and snap="strict", then press Home on the thumb at 50. The keyboard path commits 0, while a pointer at the low end selects 20. The same bypass lets a custom keyStep or an ordinary thumb bound put the thumb between stops.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbKeys.ts, packages/ui-input/src/slider.ts
- size: function
- cause: keyboard edits receive stops without the strict landing policy
- confidence: sure

## Resize watches miss padding and border changes that affect readout layout
- where: packages/ui/src/components/Slider/useResizeWatch.ts:15 (useResizeWatch)
- scenario: With two nearby below-thumb readouts, use a slider class whose hover styling adds horizontal padding to a readout wrapper. The wrapper expands without its content box changing or the slider committing a render. The observer misses the resize and ReadoutsBelow keeps its old row assignments even when the wrappers now overlap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: content-box observation for callers measuring border boxes
- confidence: sure

## Strict ordered sliders can strand a thumb by applying the step gap
- where: packages/ui/src/components/Slider/useSliderInput.ts:57 (useSliderInput)
- scenario: Set min=0, max=10, snap="strict", constraint="ordered", step=5, stops=[0, 2, 4, 6, 10], and thumbs at 0 and 6. Press ArrowRight on the first thumb. The five-unit gap limits it to 1, so the keyboard path snaps it back to 0. A pointer drag is similarly blocked. Strict mode says step no longer applies, so both should be able to reach 2.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/thumbDrags.ts, packages/ui/src/components/Slider/regionDrag.ts
- size: function
- cause: strict mode leaves the step active in ordered reach calculations
- confidence: sure

## Clamping the snap-distance map pulls values back from beyond the rail
- where: packages/ui/src/components/Slider/useSpan.ts:40 (useScale)
- scenario: On a 100px rail spanning 0–10 with step=6, a magnetic stop at 9.9 and stopSnapPx=2, press at fraction 0.91. The raw value 9.1 is eight pixels from the stop, so it rounds to 12. The distance calculation projects 12 onto fraction 1, making the stop appear only one pixel away and selecting 9.9. The step result should clamp to 10 after the snap-distance test, as sliderAt specifies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display clamping reused for out-of-range distance calculations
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
