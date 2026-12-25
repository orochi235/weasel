## A custom key step cannot jump directly between the two infinity stops
- where: packages/ui/src/components/Slider/Slider.tsx:86 (Slider)
- scenario: On a 0–100 slider with step=10 and endless="both", use keyStep to jump from the unbounded upper setting to the unbounded lower setting on PageDown by returning -Infinity. Slider replaces that result with 100 because the thumb is at the upper stop and the key moves inward. The callback's requested lower stop is reachable, as Home demonstrates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inward fallback ignores the sign of the callback result
- confidence: sure

## The Slider documentation advertises a shape prop the component cannot use
- where: packages/ui/src/components/Slider/Slider.tsx:21 (Slider)
- scenario: Follow the component's doc comment and try to pass a TrackShape directly as the Slider's shape prop. Neither overload accepts it. Even spreading an object with that extra field onto the component leaves it straight outside an Along because SliderBody only reads useRun().shape.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/types.ts
- size: design
- cause: documented standalone shape route is absent
- confidence: sure

## Strict logarithmic sliders can emit an out-of-range key step
- where: packages/ui/src/components/Slider/Slider.tsx:73 (Slider)
- scenario: Use logScale, min=1, max=100, stops=[1, 10, 100], snap="strict", a thumb at 1, and keyStep=(thumb, steps) => thumb.value + steps. Shift+ArrowLeft requests -9. The documented bounds and strict snapping should keep the thumb at 1. Instead Slider forwards the callback directly and strictKey projects -9 through logScale before clamping it. The projected value is NaN, so attract finds no candidate and returns -9 as the edit.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: function
- cause: strict key targets are projected before being bounded
- confidence: sure

## Dynamic thumb bounds see the finite placeholder for infinity
- where: packages/ui/src/components/Slider/Slider.tsx:59 (Slider)
- scenario: On a 0–100 slider with step=10 and endless="max", use two thumbs and give the first a bounds callback that caps it at 60 while the second thumb has a finite value, but permits 100 when the second is Infinity. The controlled second thumb is Infinity, yet Home/End, dragging and the first thumb's advertised reach resolve its bounds with the second thumb at 110, so the first remains capped at 60. The same second thumb is reported as Infinity to edit callbacks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds callbacks receive internal track coordinates
- confidence: sure

## Curved track hit slop still includes hidden ticks
- where: packages/ui/src/components/Slider/SliderBand.tsx:15 (SliderBand)
- scenario: Render an arc slider with trackHeight=4 and no stops, or turn off showStops. The transparent press stroke still uses the default 14px tick reach plus track slop. A press several pixels beyond the visible band and its configured slop can move the thumb, even though curvedGeometry measures the unticked reach as 4px for dragging.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: tick visibility reaches measurement but never reaches the band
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
