## With `endless` and `keyStep`, arrow keys cannot move a thumb off an infinity stop
- where: packages/ui/src/components/Slider/Slider.tsx:79 (Slider, `keyStep` wrapper)
- scenario: `<Slider endless="max" keyStep={(t, s) => t.value * 10 ** (s / 10)} …/>`. Drag or key the thumb onto the ∞ stop. ArrowLeft / ArrowDown / PageDown then do nothing. The wrapper hands the consumer `shown(t)`, whose value is `fromTrack(track.max) = Infinity`. Any arithmetic keyStep (`v + s`, `v * k`) returns Infinity. `sliderKey` (packages/ui-input/src/slider.ts:206) clamps that to the track's max, which is where the thumb already is, so `onThumbKeyDown` returns at `v === next[index].value`. Only Home leaves the stop. A `-endless` low end does the same on ArrowUp. Without `keyStep`, `crossEnd` steps the thumb back into the range. With it, `crossEnd` is skipped, and the consumer can't step out of an infinity it was handed.
- evidence: read (Slider.tsx keyStep wrapper → thumbKeys.ts:39 → slider.ts:206/218 → thumbKeys.ts:43)
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx, packages/ui-input/src/slider.ts
- size: function
- cause: a thumb on an endless stop is passed to `keyStep` as ±Infinity, and nothing handles that step back into the range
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
