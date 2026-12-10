## keyStep on an endless slider strands a thumb on the ±∞ stop: it is handed the shown value ±Infinity, so every step it computes stays infinite
- where: packages/ui/src/components/Slider/Slider.tsx:87 (Slider, `keyStep` wrapper)
- scenario: `endless="max"` with `scale={logScale}` and the documented pairing `keyStep={(t, steps) => t.value * 2 ** (steps / 10)}`. Press End (or drag) so the thumb sits on the ∞ stop. ArrowLeft: the wrapper calls `keyStep(shown(t), …)`, where `shown` maps the track value through `fromTrack` to `Infinity`; `Infinity * 2 ** (-0.1)` is `Infinity`, `sliderKey` clamps it to the track's `hi`, the value is unchanged, and nothing moves. Every arrow and Page key is dead on that stop; only Home leaves it. An additive keyStep (`t.value + steps * k`) does the same, and one that subtracts infinities returns NaN. The step back off the stop should land on `max`, the finite end, as it does without `keyStep` (that path walks the stop list or the step grid in track values). Separately, whatever `keyStep` returns is in shown values and goes back to `sliderKey` without `toTrack`, so the mapping is only one-way.
- evidence: read (Slider.tsx:87, thumbKeys.ts:39, ui-input slider.ts:206/218, quantity endless.ts:39-42)
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: function
- cause: keyStep is fed fromTrack(±∞ stop) and its result is not mapped through toTrack
- confidence: likely

## Files read
packages/ui/src/components/Slider/Slider.tsx
packages/ui/src/components/Slider/SliderBand.tsx
packages/ui/src/components/Slider/SliderBody.tsx
packages/ui/src/components/Slider/SliderMarks.tsx
packages/ui/src/components/Slider/SliderRegion.tsx
packages/ui/src/components/Slider/SliderThumb.tsx
packages/ui/src/components/Slider/index.ts
packages/ui/src/components/Slider/lab/SliderArc.stories.module.css
packages/ui/src/components/Slider/lab/SliderArc.stories.tsx
packages/ui/src/components/Slider/lab/SliderArcView.tsx

<!-- done: 1 findings, files read: 10 -->
