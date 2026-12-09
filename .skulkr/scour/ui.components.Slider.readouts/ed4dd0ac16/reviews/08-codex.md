## One empty curved readout disables collision handling for every thumb
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:47 (ReadoutsAlong)
- scenario: A custom renderReadout returns null for one thumb and text for two nearby thumbs. The empty span reports zero width, so restack resets all drops to zero and exits, leaving the two visible readouts overlapping. The empty span should be skipped and the visible readouts should still be stacked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one unmeasurable child aborts the entire pass
- confidence: sure

## Curved readout rows go stale when stop labels resize independently
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:55 (ReadoutsAlong)
- scenario: On an outward-facing arc, place two readouts close enough to need separate rows with a short stop label. If that label gains a line through its own state or a late-loading image, the larger reserved height moves the readouts out along diverging normals and may make them fit in one row. Neither wrapper changes size, so the old row drop remains until a Slider render. The reverse change can leave two readouts overlapping.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: observation tracks readout dimensions but not changes to their stop-label offset
- confidence: sure

## An empty straight readout can reserve a phantom second row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:23 (stagger)
- scenario: Render a wide label at the middle thumb and return null for another thumb whose position lies within that label. The zero-width span still participates in the horizontal interval test, increasing the reserved row count despite there being only one visible label. Empty spans should leave the visible label in a single-height row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty spans enter the collision test
- confidence: sure

## Large curved dot thumbs cover the stop labels and readouts below them
- where: packages/ui/src/components/Slider/Slider.module.css:351 (curved stop label rule), packages/ui/src/components/Slider/Slider.module.css:371 (curved readout rule)
- scenario: Use a 64px dot thumb on the default curved band and put a stop label and a below-thumb readout at the thumb's value. The thumb extends 32px from the centerline, but the label starts 11px from it with default tokens. A one-line label still leaves the readout's near edge less than 32px from that centerline. The text should clear the thumb as it does on the straight track.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curved label offsets use band and tick reach without the dot radius
- confidence: sure

## Playground range edits leave readouts and new thumbs outside the selected range
- where: packages/ui/src/components/Slider/Slider.stories.tsx:370 (PlaygroundView), packages/ui/src/components/Slider/Slider.stories.tsx:353 (withThumbInWidestGap)
- scenario: Start the Playground at its default values of 0, 0.5, and 1. Set Min to 0.75. The two lower thumbs render at the left edge but still report 0 and 0.5. Press Add and the gap search can choose 0.25, creating a third out-of-range readout. The current thumbs and insertion candidates should stay within the edited range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: thumb state is synchronized to the count but not the domain
- confidence: sure

## Switching Playground to ordered preserves an inverted thumb order
- where: packages/ui/src/components/Slider/Slider.stories.tsx:370 (PlaygroundView)
- scenario: In the default free mode, drag the first thumb past the middle one, then switch Constraint to ordered. The list keeps the higher value before the lower value, so the thumbs' neighbor limits are calculated from the wrong sides and a small drag or key step can jump a thumb past the other. Switching to ordered should establish the value order before applying neighbor limits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: constraint changes reuse a list arranged for free movement
- confidence: sure

## Files read
packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx
<!-- done: 6 findings, files read: 7 -->
