## A suppressed inline readout leaves a visible slash
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:10 (ReadoutsInline)
- scenario: Give a two-thumb slider a custom renderer that returns null for the first thumb and a value for the second. Inline placement prints a leading slash before the lone value. Suppressing the second thumb instead leaves a trailing slash. The separator should appear between visible values.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: separator keyed to the thumb index
- confidence: sure

## Inline values wrap onto separate lines and can strand their separator
- where: packages/ui/src/components/Slider/Slider.module.css:182 (.readoutInline)
- scenario: Narrow the Pair story until the flex row can fit one numeric value but has to shrink the inline readout. The spaces around the slash are wrap opportunities, so the readout can wrap and leave a slash at a line edge. Inline placement promises the values in one line beside the track.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: inline readout allows normal whitespace wrapping
- confidence: sure

## A strict track advertises a click action even when presses do nothing
- where: packages/ui/src/components/Slider/Slider.module.css:52 (strict track cursor)
- scenario: In Even Strict Stops, set Track Click to None. Hovering bare track still shows a pointer cursor, but clicking there does nothing. The same mismatch occurs on the curved strict track. The cursor should reflect whether the track takes a press.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: cursor chosen from snap mode alone
- confidence: sure

## Reducing Max can leave the strict-detent story thumb at a value absent from its track
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: Start Even Strict Stops at 1× and set Max to 0.8. The story clamps the thumb to 0.8, but the usable detents are 0.25 and 0.5, which also define the even track's span. The thumb displays 0.8 at the 0.5× end while that stop is unselected. It should rest on a remaining detent.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: story clamps to raw controls without accounting for usable detents
- confidence: sure

## Playground adds another infinite thumb instead of filling a finite gap
- where: packages/ui/src/components/Slider/Slider.stories.tsx:394 (withThumbInWidestGap)
- scenario: In Playground, enable the endless high end, focus the high thumb, press End, then click Add. With values 0, 0.5 and Infinity, the gap from 0.5 to Infinity wins and its midpoint is Infinity, so the new thumb lands on top of the existing endless thumb. Add should fill a gap within the finite range.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: infinity sentinel included in finite midpoint calculation
- confidence: sure

## The log-region story labels an endless endpoint as zero
- where: packages/ui/src/components/Slider/Slider.stories.tsx:292 (regionEdge)
- scenario: In Regions on a Log Scale, enable the endless high end. The upper region's endpoint is reported as Infinity by the slider, and trimNumber formats it as 0. The label reads like a fall to zero on a positive logarithmic track. It should identify the endless endpoint.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: finite-number formatter used for infinity
- confidence: sure

## Thumb Fit exposes a selector that cannot change either example
- where: packages/ui/src/components/Slider/Slider.stories.tsx:253 (ThumbFit.render)
- scenario: Open Thumb Fit and change its inherited Thumb Fit control. Both previews stay as they were because each supplies a fixed thumbFit after spreading the args. The side-by-side comparison should hide that control.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: inherited control for a prop fixed by the story
- confidence: sure

## Curved readouts can overlap after a theme changes their line-height offset
- where: packages/ui/src/components/Slider/Slider.module.css:413 (.reachProbe)
- scenario: On a 240px bottom arc spanning 120 degrees with 16px inset, use overhang fit, no labeled stops, and 58px by 10px block readouts at 40% and 60%. Set the readout font size to 12px and lower the theme's leading-tight token from 3 to 1 without rendering React again. Both readouts move 24px inward and can overlap while retaining the drops calculated at the wider radius. Their fixed block sizes stay the same and the probe omits the 1lh offset actually used without labels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx
- size: function
- cause: resize probe measures a different fallback than the readout transform
- confidence: likely

## Files read
packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/ReadoutsInline.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 8 findings, files read: 8 -->
