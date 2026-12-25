## A strict logarithmic Slider can emit negative infinity outside a thumb's bounds
- where: packages/ui/src/components/Slider/Slider.tsx:85 (Slider)
- scenario: Set min to 1, max to 1000, scale to logScale, endless to 'min', snap to 'strict', and stops to [1, 10, 100, 1000]. Give the thumb bounds [1, 1000] and a value of 1, and have keyStep request the negative infinity stop for a downward step from 1. The wrapper forwards -Infinity to strictKey. Passing that value to logScale.position gives NaN, so attract returns -Infinity without selecting any reachable stop and the edit emits it. The thumb should stay at 1, its lowest reachable stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.keyStep.test.tsx
- size: line
- cause: keyStep return values bypass the outward-to-track infinity mapping
- confidence: sure

## An endless logarithmic Slider gives its track painter an invalid position for negative infinity
- where: packages/ui/src/components/Slider/Slider.tsx:77 (Slider)
- scenario: Use min 1, max 1000, scale logScale, endless 'min', and a thumb with value -Infinity. In renderTrack use the documented shape.at(valueToFraction(value)) pattern to mark the thumb's value. The thumb is drawn at fraction 0 because Slider converts it to a positive track endpoint. The painter's valueToFraction(-Infinity) instead feeds the raw negative infinity into logScale and yields NaN, so the same value has no valid paint position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.renderCtx.test.tsx
- size: function
- cause: renderTrack receives the internal value map without the public value conversion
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

<!-- done: 2 findings, files read: 8 -->
