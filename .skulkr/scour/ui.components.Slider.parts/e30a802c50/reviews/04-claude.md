# Findings: ui.components.Slider_2

## An endless slider with `keyStep` cannot be keyed back off its infinity stop
- where: packages/ui/src/components/Slider/Slider.tsx:87 (Slider, `keyStep` wrapper)
- scenario: `<Slider min={1} max={1000} scale={logScale} endless="max" keyStep={(t, s) => t.value * 10 ** (s / 10)} …>` with a thumb at `Infinity`. The thumb sits on the end stop (track value `track.max`); ArrowLeft calls the wrapper, which hands `keyStep` `shown(t)`, whose value is `fromTrack(track.max)` = `Infinity`. Any arithmetic step from `Infinity` (multiply, add, `* 10 ** -0.1`) returns `Infinity`. `sliderKey` (packages/ui-input/src/slider.ts:206) takes `keyStep` over stops and the range's step grid, clamps `Infinity` to `track.max`, and `thumbKeys` sees no change, so ArrowLeft/PageDown do nothing. Only Home escapes. The built-in path (no `keyStep`) steps back to `max` through `crossEnd`; the `keyStep` path should do the same, for example by stepping a thumb on an endless stop back onto the finite end (`span.max` / `span.min`) without calling `keyStep`, or by giving `keyStep` the finite end it stands beside.
- evidence: read (Slider.tsx `keyStep`/`shown`/`fromTrack`, thumbKeys.ts, ui-input slider.ts `sliderKey`, quantity endless.ts `fromTrack`)
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: function
- cause: keyStep is handed ±Infinity at an endless stop and cannot step from it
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
