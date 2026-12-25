## Endless thumb bounds see the synthetic track value instead of infinity
- where: packages/ui/src/components/Slider/Slider.tsx:79 (Slider)
- scenario: A two-thumb interval uses an endless upper endpoint. The lower thumb's bounds callback checks whether the upper thumb is at Infinity to decide whether to enforce a minimum interval length. With max=100 and step=10 the callback sees 110, so it enforces the finite-interval rule even though the upper thumb is unlimited. BoundsCtx promises each thumb's bare amount, and edits report Infinity in this state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds callbacks run against the internal track representation
- confidence: sure

## A logarithmic track painter cannot locate an endless minimum
- where: packages/ui/src/components/Slider/Slider.tsx:77 (Slider)
- scenario: With min=1, max=1000, scale=logScale and endless="min", a custom renderTrack calls valueToFraction on the controlled thumb value to paint a marker. At -Infinity the thumb renders at the lower end using a finite synthetic stop, while the painter passes -Infinity directly to the log scale and receives NaN instead of 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: renderTrack receives the internal value map without the endless endpoint conversion
- confidence: sure

## Hidden stop labels still determine the space reserved below the track
- where: packages/ui/src/components/Slider/SliderMarks.tsx:63 (SliderStopLabels)
- scenario: A narrow track has a short first stop label and a neighboring long label that wraps over several lines. Crowding hides the long label, yet its full height still reserves space below the track and pushes the below-thumb readout down. The space should follow the labels that remain visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label height is measured before applying the crowding result
- confidence: sure

## Strict keyboard snapping can bypass a thumb's lower bound on an endless log slider
- where: packages/ui/src/components/Slider/Slider.tsx:87 (Slider)
- scenario: Use a logarithmic slider with min=1, max=100, endless="min", strict stops [1, 10, 100], and a thumb at 10 bounded to [1, 100]. A keyStep that requests -Infinity on a downward Page key passes that result straight to strict snapping. The log map yields NaN, so attraction returns the raw -Infinity and the edit reports a value outside the bounds. The key should select the nearest reachable stop, 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the custom keyboard result reaches strict snapping before conversion to a finite track value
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
