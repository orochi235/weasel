## Shift-all drag (linear) knocks every thumb off the step grid when the clamp at an end bites
- where: packages/ui/src/components/Slider/thumbDragValues.ts:97 (shiftedValues)
- scenario: min 0, max 100, step 30 (grid 0/30/60/90), thumbs at 30 and 90, allowShiftAll; shift-drag right. `snapToStep` gives dValue 30, then `clamp(…, allowedNeg, allowedPos)` cuts it to 10 (max − 90), so the thumbs land on 40 and 100. 40 is off the grid. The same happens at min whenever `min − v` is not a multiple of step, for example a thumb that was given an off-grid value. Slider's docs promise "A drag moving several thumbs keeps each on the `step` grid". The clamp should be to the largest multiple of step inside [allowedNeg, allowedPos].
- evidence: read
- severity: low
- size: line
- cause: snapped delta re-clamped to an unsnapped limit
- confidence: sure

## A hatch option given as `undefined` overrides its default and paints NaN/"undefined" into the track
- where: packages/ui/src/components/Slider/paintGradientTrack.tsx:57 (paintGradientTrack), packages/ui/src/components/Slider/paintGradientTrack.tsx:47
- scenario: `paintGradientTrack({ gradient, activeRange: [20, 80], hatch: { angleDeg: props.angle } })` with `props.angle` undefined. `{ ...DEFAULT_HATCH, ...hatch }` copies the explicit undefined over 135, so the straight track's background becomes `repeating-linear-gradient(undefineddeg, …)`. That makes the whole `background` declaration invalid, so the gradient disappears along with the hatch. On a curve it becomes `rotate(NaN)`, or `strokeOpacity` NaN when `dim` is the undefined one. Defaults should apply per field (`hatch?.angleDeg ?? 135`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/paintGradientTrack.tsx
- size: line
- cause: object spread lets undefined override defaults
- confidence: sure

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

<!-- done: 2 findings, files read: 14 -->
