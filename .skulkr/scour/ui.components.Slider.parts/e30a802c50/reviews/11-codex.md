## Endless track painters receive the internal value mapping
- where: packages/ui/src/components/Slider/SliderBody.tsx:84 (SliderBody)
- scenario: Use a positive logarithmic slider with an endless minimum and use renderTrack to paint a marker at -Infinity. TrackCtx.valueToFraction(-Infinity) sends -Infinity into the logarithmic mapper and produces NaN, while the thumb at -Infinity is drawn at the finite surrogate stop. The painter should get the same fraction as the thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: function
- cause: track painter bypasses endless value conversion
- confidence: sure

## Bounds callbacks see finite sentinels for endless thumb values
- where: packages/ui/src/components/Slider/Slider.tsx:59 (Slider)
- scenario: In a timeout-range editor with max 60, step 5, and endless max, make the lower thumb's bounds cap it at 55 when the upper thumb is finite and allow 60 when the upper thumb is Infinity. The controlled upper thumb is Infinity, but the bounds callback sees 65 and applies the finite cap. BoundsCtx promises the thumbs' bare amounts.
- evidence: read
- severity: medium
- size: function
- cause: bounds callbacks bypass outward value conversion
- confidence: sure

## A custom key step to negative infinity can bypass strict bounds on a log slider
- where: packages/ui/src/components/Slider/Slider.tsx:83 (Slider)
- scenario: On a positive log slider with stops [1, 10, 100], strict snapping and an endless minimum, give the thumb bounds [1, 100] and let keyStep return -Infinity when stepping down from 1. Its log-scale fraction is NaN, so no reachable stop wins the comparison and strict snapping returns the original -Infinity. The edit emits -Infinity even though the first reachable stop is 1.
- evidence: read
- severity: medium
- size: line
- cause: custom key destinations bypass endless value conversion
- confidence: sure

## Slider documents a shape prop that its public overloads do not accept
- where: packages/ui/src/components/Slider/Slider.tsx:21 (Slider)
- scenario: Follow the Slider doc comment and pass a TrackShape directly as shape. Neither overload accepts the prop, and SliderBody reads the shape exclusively from the Run context.
- evidence: read
- severity: low
- size: line
- cause: stale public documentation
- confidence: sure

## An empty curved slider ignores the configured thumb size when fitting the track
- where: packages/ui/src/components/Slider/SliderBody.tsx:62 (SliderBody)
- scenario: Render a curved slider with thumbSize={40}, the default inside fit, no thumbs, and onAddThumb. The track uses 7px end insets until the first thumb mounts. The same point on the band maps to a different value before adding the first thumb and after its width is measured and the inset grows to 20px. The configured thumb size should determine the span before the first press.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded empty-track thumb measurement
- confidence: sure

## Files read

packages/ui/src/components/Slider/Slider.tsx
packages/ui/src/components/Slider/SliderBand.tsx
packages/ui/src/components/Slider/SliderBody.tsx
packages/ui/src/components/Slider/SliderMarks.tsx
packages/ui/src/components/Slider/SliderRegion.tsx
packages/ui/src/components/Slider/SliderThumb.tsx
packages/ui/src/components/Slider/alongBox.ts
packages/ui/src/components/Slider/index.ts

<!-- done: 5 findings, files read: 8 -->

