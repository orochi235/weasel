# Findings: ui.components.Slider_2

## A tagged thumb from `onAddThumb` is not untagged on the plain path, so `ordered` insertion compares against a Quantity object
- where: packages/ui/src/components/Slider/Slider.tsx:71 (Slider, plain-path return)
- scenario: a `Slider<Thumb<Quantity>>` whose current thumbs are all bare numbers (so `tagged` is false and `endless` is unset) takes the plain path, which hands `props.onAddThumb` straight to `SliderBody`. If `onAddThumb` returns a tagged thumb (`{ value: qty(...) }`), `useSliderPointer` (line 74) evaluates `t.value > created.value` against a Quantity object under `constraint: 'ordered'`, so the new thumb is appended instead of inserted in value order. Placement then reads `created.value` as a track number. The tagged path (line 85) runs `onTrack(untagThumb(made), …)` on the same callback, so the two paths handle the result differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.tsx
- size: line
- cause: onAddThumb result untagged on one path only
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
