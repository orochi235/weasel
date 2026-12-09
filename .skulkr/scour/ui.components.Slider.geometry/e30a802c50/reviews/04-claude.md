## A thumb's `bounds` are not intersected with `min..max` on the drag path, so aria-valuemin/max can lie outside the slider (the key path intersects them)
- where: packages/ui/src/components/Slider/thumbDragValues.ts:15 (draggedValue), :21 (reachOf)
- scenario: thumbs `[{ value: 20, bounds: ({ thumbs, index }) => [thumbs[index-1]?.value ?? -Infinity, thumbs[index+1]?.value ?? Infinity] }, …]` (the neighbor-relative pattern `BoundsCtx` exists for), min 0, max 100. `reachOf` calls `draggedValue(…, -Infinity, …)` → `clamp(-Infinity, -Infinity, hi)` = -Infinity, so SliderBody publishes `aria-valuemin="-Infinity"` (and `aria-valuemax="Infinity"` for the last thumb); a fixed `bounds: [-50, 150]` publishes -50/150. Under `constraint: 'ordered'`, `clampOrdered(…, lo, hi, …)` is handed the unintersected `lo`/`hi` as its min/max, so it does not hold it either. `sliderKey` (ui-input slider.ts:199-201) answers the same question with `Math.max(min, bLo)` / `Math.min(max, bHi)`, so Home/End and the published limits disagree. Should be: `lo = max(span.min, bLo)`, `hi = min(span.max, bHi)`, as the key path does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/thumbDragValues.ts
- size: line
- cause: bounds not intersected with span
- confidence: sure

## A curved slider's drop-off reach counts stop ticks that are not drawn, and a straight one never counts them
- where: packages/ui/src/components/Slider/sliderGeometry.ts:93 (reachOf), :64 (lineGeometry measure)
- scenario: curved slider with `onRemoveThumb`, `trackHeight={4}`, no `stops` (or `showStops: false`): `reachOf` returns `max(4, --rp-tick-length ?? 14)` = 14, so a drag must go 1.5 × 14 = 21px off the band to drop a thumb instead of 6px; the tick length is used though no ticks exist. The straight geometry answers the same question with `reach: height`, ignoring ticks even when they are drawn. Two answers to "what a drag has to clear"; the curved one should fall back to the band when no stop marks are shown.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/sliderGeometry.ts, packages/ui/src/components/Slider/useSliderGeometry.ts
- size: function
- cause: reach ignores whether ticks are drawn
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

<!-- done: 2 findings, files read: 14 -->
