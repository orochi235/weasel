## Straight readouts keep stale rows when their contents resize
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:43 (ReadoutsBelow)
- scenario: Two readouts initially fit side by side, then a web font loads or a stateful custom readout expands without a Slider render → the absolutely positioned span grows without resizing the observed row, so the labels overlap instead of taking separate rows. The reverse change can leave an unnecessary extra row.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: observes the container but does not observe its readouts
- confidence: sure

## Curved readouts can overlap across the seam of a closed run
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)
- scenario: Place a two-thumb Slider with below-thumb readouts and thumbFit="overhang" on a full circle and put the thumbs at minimum and maximum → the two readouts land at the same physical point but their measured centers are a circumference apart, so both take row zero instead of separating.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: collision checks use unwrapped arc distance
- confidence: sure

## Tall straight stop labels spill into below-thumb readouts
- where: packages/ui/src/components/Slider/Slider.module.css:219 (.withStopLabels .row)
- scenario: Give a labeled stop a two-line React node and put a below-thumb readout at the same stop → the stop label extends beyond the single line reserved by the stylesheet and overlaps the readout instead of pushing it down.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderMarks.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: stop-label space is fixed to one line
- confidence: sure

## Large dot thumbs cover the labels the slider places underneath
- where: packages/ui/src/components/Slider/Slider.module.css:150 (.readoutsBelow)
- scenario: Use a 32px dot on a 4px straight track with below-thumb readouts → the dot extends about 14px below the track centerline-adjusted lower edge while the readouts start about 4px beyond the track border, so their boxes intersect. Stop labels have the same clearance problem, and curved labels offset by the band reach also fail to clear a dot larger than that reach.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: label clearance ignores dot diameter
- confidence: sure

## Curved readout rows overlap when a custom readout is taller than one line
- where: packages/ui/src/components/Slider/Slider.module.css:358 (.readoutsAlong > .readoutAlong)
- scenario: Render two nearby curved readouts with identical three-line custom content → the width check assigns separate rows, but the CSS moves the second readout by only one line height, so the readouts still overlap instead of clearing each other.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx
- size: design
- cause: row spacing uses line height instead of rendered height
- confidence: sure

## The log-scale story lets its own controls crash the preview
- where: packages/ui/src/components/Slider/Slider.stories.tsx:258 (RegionsOnALogScale)
- scenario: Change Min from 1 to 0 in the story controls → Wrapper forwards zero to the Slider and logScale throws on the nonpositive domain, taking down the example. The control should preserve a positive domain.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: inherited unrestricted numeric domain controls
- confidence: sure

## Adding a Playground thumb can violate the ordered constraint
- where: packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)
- scenario: Start with three thumbs at 0, 0.5, and 1, choose ordered, and change Thumb count directly to five → the appended values are 0.75 and 1, leaving the sequence [0, 0.5, 1, 0.75, 1]. The new thumb appears before an existing thumb that the Slider treats as its predecessor.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: append positions ignore the current final thumb
- confidence: sure

## The gradient hatch stories lose their active bands when free thumbs cross
- where: packages/ui/src/components/Slider/Slider.stories.tsx:237 (ActiveRangeHatchStory)
- scenario: In ActiveRangeHatch or HueAlongADial, set Constraint to Free and drag the first thumb past the second → the story passes a descending activeRange and the painter hatches from each outside edge past the opposite boundary, covering the whole interval between the thumbs instead of keeping it at full strength. HueAlongADialStory builds the same tuple at line 306.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: painter receives thumb order instead of numeric bounds
- confidence: sure

## Log scale region labels spill out when their regions collapse
- where: packages/ui/src/components/Slider/Slider.stories.module.css:9 (.region)
- scenario: In RegionsOnALogScale, drag the first thumb to the minimum → the outer region's width goes to zero but its centered label (for example “1–1”) still paints across the thumb and outside the track. Narrow regions should clip their text or omit it when it will not fit.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: centered labels paint outside a shrinking region
- confidence: sure

## Playback rate story overstates how many rates crowd the first fifth
- where: packages/ui/src/components/Slider/Slider.detents.stories.tsx:39 (DetentsPlaybackRate)
- scenario: Put the story's rates on a linear track from 0.25 to 4 → only 0.25, 0.5, and 1 fall in the first fifth, including its boundary. The fourth rate, 2, is about 47% across the track, contrary to the example's explanation.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: incorrect estimate of the linear positions
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 10 findings, files read: 7 -->
