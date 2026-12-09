# Findings: ui.components.Slider_3

## A shift-all drag that stops at `max` leaves every other thumb off the step grid when `max - min` is not a multiple of `step`
- where: packages/ui/src/components/Slider/thumbDragValues.ts:97 (shiftedValues)
- scenario: `min: 0, max: 95, step: 10, allowShiftAll`, with thumbs at 20 and 90. Shift-drag right. `snapToStep(dx * 95, 10, 0)` gives a delta that is a multiple of 10, but `allowedPos = 95 - 90 = 5` clamps it to 5, and the thumbs land on 25 and 95. 25 is off the grid. The `SliderProps` doc says "A drag moving several thumbs keeps each on the `step` grid". The delta should only be clamped to the largest multiple of `step` that keeps every thumb in range, or the thumb that stops at `max` should be the only one off the grid. The same thing happens at `min` when thumbs sit on a grid that does not start at `min`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: line
- cause: clamp applied after the step snap
- confidence: likely

## Files read
packages/ui/src/components/Slider/lab/sliderArcConfig.ts
packages/ui/src/components/Slider/lab/useTwinMeasure.ts
packages/ui/src/components/Slider/paintGradientCurve.tsx
packages/ui/src/components/Slider/paintGradientTrack.module.css
packages/ui/src/components/Slider/paintGradientTrack.tsx
packages/ui/src/components/Slider/sliderGeometry.ts
packages/ui/src/components/Slider/sliderSlop.module.css
packages/ui/src/components/Slider/staggerRows.ts
packages/ui/src/components/Slider/stops.ts
packages/ui/src/components/Slider/tagged.ts
packages/ui/src/components/Slider/testing/stubRect.ts
packages/ui/src/components/Slider/thumbDragValues.ts
packages/ui/src/components/Slider/thumbKeys.ts
packages/ui/src/components/Slider/types.ts

<!-- done: 1 findings, files read: 14 -->
