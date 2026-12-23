## A hidden straight readout can push a visible readout onto a second row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:26 (stagger)
- scenario: A two-thumb slider's custom renderer returns null for the first thumb and text for the second. Drag the free thumbs to the same value. The empty span still enters the collision solver, so the visible label drops one row and the slider reserves two rows even though only one label is visible.
- evidence: read
- severity: medium
- size: function
- cause: zero-width spans enter collision placement
- confidence: sure

## A tall curved readout can move an earlier readout into an occupied row
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:51 (ReadoutsAlong)
- scenario: Use a path with two rightward runs 40 px apart and 10 px tall labels. Put two thumbs at the same spot on the first run and one directly below them on the second. The duplicate moves down 14 px and clears the lower label. Put a 36 px tall multiline readout far to the side in row zero as the last item. The solver grows row zero and recomputes the duplicate's drop as 40 px, so it now sits directly over the lower label. The final placement should still clear the lower label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/stackAlong.ts
- size: function
- cause: final row heights change positions after collision checks
- confidence: sure

## Fractional log domains display zero for every region boundary
- where: packages/ui/src/components/Slider/Slider.stories.tsx:281 (RegionsOnALogScale)
- scenario: Set Min to 0.01 and Max to 0.1 in the story controls. All three region labels read 0–0 because both endpoints of every region are rounded to integers. They should display the distinct positive boundaries of the regions being dragged.
- evidence: read
- severity: low
- size: line
- cause: integer formatting of fractional values
- confidence: sure

## Long endpoint labels overflow the track even in ends-only mode
- where: packages/ui/src/components/Slider/Slider.module.css:251 (.stopLabel)
- scenario: Render an ends-only slider in a 120 px panel with an end label whose text measures 150 px. The nowrap label is still 150 px wide. Its translation aligns one edge with the track, so the opposite edge spills into adjacent content despite the endpoint containment promised by EndStopLabelsOnly. The track needs to contain the label or explicitly constrain its visible width.
- evidence: read
- severity: low
- size: function
- cause: endpoint translation constrains position alone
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
