## An endless log slider throws when its finite range collapses
- where: packages/ui/src/components/Slider/Slider.tsx:54 (Slider)
- scenario: A log-scaled duration slider with endless="min" reaches min=max=0.1 after its finite limits change. The log scale accepts the equal endpoints and inverts to the same value, yielding a zero gap. endlessTrack falls back to a gap of 1, and SliderBody attempts to construct a log scale over [-0.9, 0.1], which throws. A collapsed positive range should still render with a valid scale domain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: additive fallback gap applied to a logarithmic domain
- confidence: sure

## A strict log slider can step past a thumb's lower bound
- where: packages/ui/src/components/Slider/Slider.tsx:88 (Slider)
- scenario: Set min=1, max=100, stops=[1, 10, 100], snap="strict", scale=logScale and endless="min", with a thumb at 1 bounded to [1, 100]. A keyStep that returns -Infinity when stepping down asks for the endless value. The wrapper passes -Infinity to the log position map, which yields NaN. The strict stop search returns -Infinity unchanged and the edit reports it despite the bound that excludes the endless stop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: outward infinity passed into the internal scale
- confidence: sure

## Dynamic thumb bounds receive the endless stop's surrogate value
- where: packages/ui/src/components/Slider/Slider.tsx:59 (Slider)
- scenario: On a 0–100 duration slider with step=10 and endless="max", a second thumb has value Infinity for an open end. The first thumb computes its upper bound from the second thumb as Number.isFinite(end) ? end - 20 : 100. Bounds receives 110, so it caps the first thumb at 90 even though the open end leaves the full finite range available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: internal thumb values passed unchanged to bounds callbacks
- confidence: sure

## An endless log track painter cannot map its thumb's outward value
- where: packages/ui/src/components/Slider/Slider.tsx:77 (Slider)
- scenario: A slider with min=1, max=1000, scale=logScale and endless="min" has a thumb at -Infinity. Its renderTrack callback uses the documented valueToFraction(thumb.value) mapping to draw a fill up to the thumb. The unwrapped map passes -Infinity into the log scale and returns NaN, while the thumb itself is drawn at fraction 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painter receives the internal track map without conversion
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

<!-- done: 4 findings, files read: 8 -->
