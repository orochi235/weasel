## Empty straight readouts can reserve an extra row
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:27 (stagger)
- scenario: Two free thumbs coincide, and a custom renderReadout returns text for one and null for the other (the all-null form is used in Slider.readouts.browser.test.tsx). The zero-width point falls inside the visible label's interval, so it is assigned a second row and the slider reserves twice the visible label's height. Only the visible label needs a row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.readouts.browser.test.tsx
- size: function
- cause: empty boxes participate in row allocation
- confidence: sure

## Curved readouts can overlap stop labels at nearby positions
- where: packages/ui/src/components/Slider/Slider.module.css:375 (.readoutsAlong > .readoutAlong)
- scenario: Put a roughly 120px-wide custom stop label on a circle with a 100px track radius and a thumb about 25 degrees away. With the default band, a 12px-tall stop label spans roughly 111–123px along its own normal. The first readout's center sits about 129px from the circle center, projecting about 117px along the stop label's normal and 55px along its tangent. The readout center lands inside the stop label even though their radial rows are separated at a shared angle. Both texts should remain legible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx, packages/ui/src/components/Slider/SliderBody.tsx, packages/ui/src/components/Slider/stackAlong.ts
- size: design
- cause: row clearance considers label height without accounting for neighboring tangents
- confidence: sure

## An endpoint label wider than the track still spills outside it
- where: packages/ui/src/components/Slider/Slider.module.css:251 (.stopLabel[data-edge])
- scenario: Use stopLabels="ends" in a 100px-wide settings column and give an endpoint a 120px-wide localized label. The nowrap label is translated to align one edge with the track, leaving the opposite edge outside the control. The EndStopLabelsOnly story promises that wide endpoint labels stay inside it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderMarks.tsx
- size: function
- cause: one-sided anchoring with no width constraint
- confidence: sure

## Adding a Playground thumb can transfer focus to a different thumb
- where: packages/ui/src/components/Slider/Slider.stories.tsx:366 (withThumbInWidestGap)
- scenario: In the three-thumb default, hold the middle thumb at 0.5 with a pointer and use the focused Add button from the keyboard to increase the count to four. The new 0.25 thumb takes index 1, and the old 0.5 thumb moves to index 2. SliderBody keys these unnamed thumbs by index, so the existing thumb element now represents the new thumb. The edit locator also loses the original thumb because the array length changed. The original thumb should retain its identity across the insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inserting thumbs without stable IDs
- confidence: sure

## A slider with stop labels adds label padding to nested sliders
- where: packages/ui/src/components/Slider/Slider.module.css:225 (.withStopLabels .row)
- scenario: Render a straight slider with stop labels and a nested slider with no stop labels in its region. The outer slider's descendant selector also matches the inner slider's row, so the inner slider reserves space for stop labels it never renders. The inner row should reserve space only for its own decorations.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unscoped descendant selector
- confidence: sure

## The log scale story can label every region as zero to zero
- where: packages/ui/src/components/Slider/Slider.stories.tsx:282 (RegionsOnALogScale)
- scenario: Set the story's Min and Max controls to 0.01 and 0.1. The log scale accepts the positive fractional domain, but rounding each region endpoint to an integer renders all three distinct intervals as 0–0. The labels should distinguish the intervals at the scale the controls allow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional integer rounding of region bounds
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
