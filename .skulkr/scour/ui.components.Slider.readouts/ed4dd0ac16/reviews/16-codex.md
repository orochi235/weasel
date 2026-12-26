## Inline readouts show separators for empty values
- where: packages/ui/src/components/Slider/ReadoutsInline.tsx:10 (ReadoutsInline)
- scenario: A two-thumb Slider uses renderReadout to return null for the first thumb and "75%" for the second. The inline output displays "/ 75%". Suppressing both values still displays a slash. Separators should appear between visible values.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsInline.tsx
- size: function
- cause: separators use the thumb index
- confidence: sure

## Curved slider styles displace a nested straight slider's thumbs and marks
- where: packages/ui/src/components/Slider/Slider.module.css:340 (.curved descendant selectors)
- scenario: A curved slider's custom readout contains a straight Slider under a fresh RunScope. The outer curved selector still matches the inner thumb, ticks and stop labels. It overrides their straight-track positioning with curved positioning, including dropping the thumb's centering margin and applying a curved height. The nested control should use its own track geometry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: unscoped curved descendant selectors
- confidence: sure

## Inline readouts wrap onto multiple lines and can squeeze the track to zero
- where: packages/ui/src/components/Slider/Slider.module.css:182 (.readoutInline)
- scenario: Increase the Pair or ThreeStops story's displayed precision through a wider numeric domain, or use several unit-bearing readouts in a narrow property panel. The flex item can wrap at its slash separators despite the inline renderer's one-line layout contract. If the longest unbreakable value fills the row, the track can shrink to zero because its minimum width is zero.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: design
- cause: no width allocation for the inline readout and track
- confidence: sure

## Switching the magnetic-stop story to strict leaves its thumb between detents
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: Open EvenMagneticStops at 1.3× and select strict snapping in the controls. The story's thumb remains at 1.3× between the 1× and 2× detents until the next interaction. The example should move its controlled value onto a valid stop as soon as strict mode is selected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: function
- cause: story reconciliation ignores strict snapping
- confidence: sure

## A nested slider inherits the outer slider's per-instance dimensions
- where: packages/ui/src/components/Slider/Slider.module.css:5 (.root)
- scenario: In the nested-region setup from Slider.stopLabels.browser.test.tsx, the outer Slider supplies thumbSize={40} and the inner Slider omits thumbSize. The nested thumb and rail inset use 40px and 20px respectively, while the same inner Slider rendered alone uses 14px and 7px. An outer trackHeight prop likewise changes the nested track's height. Per-instance props should size only their own slider.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: per-instance metrics are written to inheriting theme variables
- confidence: sure

## Editing the bounds can leave an even-spaced story showing an unreachable value
- where: packages/ui/src/components/Slider/Slider.stories.tsx:74 (keptTo)
- scenario: In EvenMagneticStops, raise Min from 0.25 to 1.2 while the initial thumb is at 1.3×. Only 2× and 4× remain as stops, so the even span starts at 2×. The thumb draws directly over 2× while the readout still says 1.3×. The controlled value should stay within the displayed span after the bounds change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: function
- cause: story uses raw bounds instead of the effective even span
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/ReadoutsInline.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 6 findings, files read: 8 -->
