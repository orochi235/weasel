## Straight readouts keep stale rows when a label changes size independently
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:43 (ReadoutsBelow)
- scenario: Two nearby thumbs start with short readouts on the same row. A custom readout updates its own text to a longer value, or its web font finishes loading, without a Slider render. The absolutely positioned spans resize without resizing the observed wrapper, so the labels overlap instead of restacking.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsBelow.tsx
- size: function
- cause: resize observer watches only the wrapper
- confidence: sure

## Curved readouts overlap across the seam of a ring
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)
- scenario: Use a full-circle Along with thumbFit="overhang", below-thumb readouts, and thumbs at the minimum and maximum. The two readouts are placed at the same point with the same orientation, but the row allocator treats them as an entire circumference apart. Both stay in row zero and overlap instead of being staggered.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/ReadoutsAlong.tsx
- size: design
- cause: linear collision intervals for a circular layout
- confidence: sure

## Curved readout rows overlap when a custom readout is taller than one line
- where: packages/ui/src/components/Slider/Slider.module.css:358 (.readoutsAlong > .readoutAlong)
- scenario: Give two coincident thumbs custom readouts with two lines each using a line break. They are assigned separate rows, but their centers are only one line height apart, so the lower line of one readout collides with the upper line of the other. Separate rows should clear the actual rendered heights.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx, packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: fixed line-height row pitch
- confidence: sure

## Large straight dot thumbs cover labels below a thin track
- where: packages/ui/src/components/Slider/Slider.module.css:129 (.thumb.dot)
- scenario: Set thumbShape="dot", thumbSize={32}, trackHeight={8}, and readoutPlacement="below-thumb". The centered dot extends roughly 12px below the track, while the readout starts only 4px below the row under the default spacing, so the dot paints into the readout. The label should clear the rendered thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: line
- cause: label clearance ignores dot protrusion
- confidence: sure

## Later regions intercept presses on the right side of idle thumbs
- where: packages/ui/src/components/Slider/Slider.module.css:363 (.region)
- scenario: On RegionsOnALogScale, press the right half of the first idle thumb, just inside its visible border. The middle region begins at the thumb center and is painted after the thumb at the same stacking level, so it receives the press and can move both thumbs. A press on the visible thumb should move that thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: line
- cause: regions and idle thumbs share a stacking level
- confidence: sure

## A multiline stop label runs into the straight slider's readout
- where: packages/ui/src/components/Slider/Slider.module.css:219 (.withStopLabels .row)
- scenario: Give a straight slider a stop at its thumb's value with label={<>Slow<br />motion</>} and enable below-thumb readouts. The stop-label row reserves one line regardless of the rendered label height, so the second line paints into the readout below. The reserved space should clear both lines.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css, packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: fixed one-line stop-label reservation
- confidence: sure

## Playground adds a coincident thumb each time the Add button is pressed at startup
- where: packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)
- scenario: Open Playground at its defaults. It starts with thumbs at 0, 0.5, and 1. Clicking Add appends another thumb at 1, directly on top of the existing maximum thumb, and further additions do the same. The extra thumbs are indistinguishable by position until dragged apart. Increasing the control directly from 3 to 5 also appends 0.75 after 1, violating the value order if Ordered is selected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: function
- cause: new positions assume existing thumbs were spaced for the new count
- confidence: sure

## Playback rate story overstates how many stops a linear track crowds at the start
- where: packages/ui/src/components/Slider/Slider.detents.stories.tsx:39 (DetentsPlaybackRate)
- scenario: Compare the five example rates on a linear 0.25–4 range. The first fifth ends at 1, so it includes at most the first three rates. The fourth rate, 2, sits about 47% along the track instead of in the first fifth as the story claims.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.detents.stories.tsx
- size: line
- cause: incorrect linear range calculation in the story description
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 8 findings, files read: 7 -->
