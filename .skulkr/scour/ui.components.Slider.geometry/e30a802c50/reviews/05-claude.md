# Findings: ui.components.Slider_3

## A thumb's `bounds` wider than `min..max` is never intersected with the span, so its aria limits report values the slider cannot reach
- where: packages/ui/src/components/Slider/stops.ts:7 (resolveBounds); packages/ui/src/components/Slider/thumbDragValues.ts:21 (reachOf)
- scenario: `<Slider min={0} max={100} thumbs={[{ value: 50, bounds: [-20, 200] }]} />`. `resolveBounds` returns `[-20, 200]` as given; `reachOf` clamps ±Infinity to it, so `SliderBody` publishes `aria-valuemin=-20` / `aria-valuemax=200` while a drag can only reach 0..100 (the pointer fraction is clamped to the span). `bounds` is documented in types.ts as narrowing the range a thumb may move in, so the result should be `[max(lo, min), min(hi, max)]`. The same unintersected pair is handed to `sliderKey` as `bounds` in thumbKeys.ts, so any key path that trusts `bounds` over `min/max` can step the value outside the span. Under `endless`, a bound of `Infinity` (natural in consumer values) reaches `aria-valuemax` as `Infinity` in track space for the same reason.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/stops.ts
- size: line
- cause: bounds not clamped to the span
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
