# Findings: ui.components.Slider_3

## A thumb's aria-valuemin/aria-valuemax take its `bounds` unclipped to the track, so they report values past `min`/`max` (even ±Infinity)
- where: packages/ui/src/components/Slider/thumbDragValues.ts:8 (draggedValue), :20 (reachOf)
- scenario: `min: 0, max: 100`, thumb with `bounds: ({ thumbs, index }) => [thumbs[index - 1]?.value ?? -Infinity, thumbs[index + 1]?.value ?? Infinity]`, or a fixed `bounds: [-50, 150]`. `reachOf` (called from SliderBody.tsx:102 for `limits`) runs `draggedValue(..., -Infinity, ...)`, which is `clamp(-Infinity, lo, hi)` with `lo` taken straight from `resolveBounds`. The result is `-50` or `-Infinity`, and that becomes aria-valuemin. The keyboard path answers the same question differently: `sliderKey` (ui-input/src/slider.ts:200) intersects the bounds with `[min, max]`, so Home lands on 0. The published limit says the thumb can go somewhere no key or drag can take it. It should be `[max(min, lo), min(max, hi)]`, as the key path does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: line
- cause: bounds not intersected with span; two answers to the thumb's limits
- confidence: sure

## A shift-all drag that runs into an end leaves the thumbs off the step grid when `max - min` is not a multiple of `step`
- where: packages/ui/src/components/Slider/thumbDragValues.ts:95 (shiftedValues, linear branch)
- scenario: `min 0, max 10, step 3`, `allowShiftAll`, thumbs at 3 and 9. Shift-dragging right by one step snaps `dValue` to 3. It is then clamped to `allowedPos = max - 9 = 1`, so the thumbs land at 4 and 10, which are off the grid. The doc in this file and the doc on `SliderProps` (types.ts) both promise that "A drag moving several thumbs keeps each on the `step` grid". The delta should be clamped to the largest whole number of steps that fits, not to the raw room left.
- evidence: read
- severity: low
- size: line
- cause: delta clamped after snapping, to a non-step amount
- confidence: sure

## The curved gradient track takes hatch options given as `undefined` over the defaults, drawing a NaN pattern
- where: packages/ui/src/components/Slider/paintGradientTrack.tsx:46 and :56 (paintGradientTrack)
- scenario: `paintGradientTrack({ gradient, activeRange: [20, 80], hatch: { angleDeg: undefined, stripe: 3 } })`. A caller spreading optional settings will pass this. `{ ...DEFAULT_HATCH, ...hatch }` replaces `angleDeg` with `undefined`. The straight path then emits `repeating-linear-gradient(undefineddeg, …)`, which is an invalid layer, so the whole `background` declaration is dropped and the track paints nothing. The curved path emits `rotate(NaN)`. An unset field should fall back to its default.
- evidence: read
- severity: low
- size: line
- cause: object spread lets explicit undefined override defaults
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

<!-- done: 3 findings, files read: 14 -->
