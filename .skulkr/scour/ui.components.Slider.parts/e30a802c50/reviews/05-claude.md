# Findings: ui.components.Slider_2

## An endless slider's `keyStep` is handed the thumb at ±Infinity and its answer is used as a track value unmapped, so keys can't leave the infinity stop and can park a thumb between `max` and the stop
- where: packages/ui/src/components/Slider/Slider.tsx:79 (Slider, the `keyStep` wrapper)
- scenario: `<Slider min={1} max={100} endless="max" keyStep={(t, s) => t.value * 2 ** (s / 4)} …/>` with the thumb on the ∞ stop. ArrowLeft calls `keyStep(shown(t))`, where `shown` maps the track value through `fromTrack`, so the consumer sees `value: Infinity` and returns `Infinity` (any additive or multiplicative step does; a `Math.log`-based one returns NaN). `sliderKey` (packages/ui-input/src/slider.ts:206,218) clamps that to the track's end, so the thumb never steps back into the range. Going the other way, `keyStep` at `max` = 100 returns about 118.9, a value in the consumer's units, which SliderBody takes as a track position: it is clamped to the end stop only if it is past it, otherwise the thumb sits between `max` and the stop, drawn off every stop, while `fromTrack` reports `max` or `Infinity` depending on which half it landed in. Expected: from ∞ a key step down lands on `max` (as the built-in step path does through `crossEnd`), and a `keyStep` result past `max` maps through `toTrack`/the end stop instead of being used raw.
- evidence: read (Slider.tsx keyStep wrapper; thumbKeys.ts:39; slider.ts sliderKey; quantity endless.ts fromTrack)
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: function
- cause: keyStep result not mapped back onto the track; no rule for stepping off the infinity stop
- confidence: likely

## With no stops inside `[min, max]`, an endless slider passes the consumer's out-of-range stops through raw, and SliderBody makes them reachable past `max`
- where: packages/ui/src/components/Slider/Slider.tsx:63 (Slider, the `stops` memo)
- scenario: `min={0} max={100} step={10} endless="max" stops={[105]}`. `useSpan` drops 105 (outside 0..100), so `stopList` is empty and the memo returns `props.stops` unfiltered. SliderBody's `usableStops` then filters against the extended track (0..110), keeps 105, draws a tick there, and drags or arrow keys land on it; `fromTrack(105)` reports `Infinity`. Given `stops={[50, 105]}` instead, the non-empty branch rebuilds the list from `stopList` and 105 is dropped. So the same out-of-range stop is ignored or honored depending on whether any other stop is in range. Expected: the empty case returns `stopList` (empty) too, so out-of-range stops are ignored both ways.
- evidence: read (Slider.tsx stops memo; useSpan.ts; ui-input slider.ts usableStops)
- severity: low
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: line
- cause: early return uses unfiltered props.stops
- confidence: sure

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

<!-- done: 2 findings, files read: 10 -->
