## Empty straight readouts can push visible labels onto extra rows
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:27 (stagger)
- scenario: A custom renderReadout returns null for the first of two coincident thumbs and text for the second. Both spans enter collision detection, and the empty span's point conflicts with the visible label, making the row reserve two lines even though only one label is visible. Empty spans should consume no collision space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-width spans included in staggering
- confidence: sure

## Curved stop labels overprint at the seam of a full ring
- where: packages/ui/src/components/Slider/Slider.module.css:354 (.curved .stopLabel)
- scenario: Render a slider on a full ring with labeled minimum and maximum stops and the default stopLabels mode. Fractions 0 and 1 share the same point and normal, so the two labels print over each other. SliderStopLabels only marks crowded labels on straight tracks, while the curve rule gives both ends the same offset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: curved labels bypass collision handling
- confidence: sure

## Switching Playground to ordered can retarget a live drag
- where: packages/ui/src/components/Slider/Slider.stories.tsx:378 (thumbsFor)
- scenario: In free mode, drag the minimum thumb past its middle neighbor and release. Start another drag on that same thumb, then switch the constraint to ordered with the keyboard while holding the pointer. Sorting keeps the same length and moves that thumb to another index. The active edit locates anonymous thumbs by index and writes to the old slot, now occupied by its neighbor. The edit should follow the original thumb or end.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sorting index-addressed thumbs during an edit
- confidence: sure

## The log-scale story prints distinct fractional region boundaries as the same value
- where: packages/ui/src/components/Slider/Slider.stories.tsx:281 (RegionsOnALogScale)
- scenario: Set the story's Min to 0.1 and Max to 1. Its middle region spans approximately 0.215 to 0.464, but the region text reads 0–0 while the thumb readouts show distinct fractional values. Region labels should retain enough precision for the permitted domain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional integer rounding
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx

<!-- done: 4 findings, files read: 7 -->
