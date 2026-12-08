## Straight readouts keep stale rows when their content resizes independently
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:43 (ReadoutsBelow)
- scenario: Two initially short readouts fit side by side. A custom readout loads an image or updates its own text without rerendering the slider. Its absolute span grows while the observed row keeps its explicit size, so the readouts overlap or the taller content spills into the next control. The row should be measured again when a readout changes size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsBelow.tsx
- size: function
- cause: resize observer watches only the containing row
- confidence: sure

## Curved readouts can overlap where distant points on the track meet
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)
- scenario: Put two below-thumb readouts at the ends of a nearly closed circular track. The endpoints can be only a few pixels apart while their distances measured along the track differ by almost its full length. Both readouts stay in row zero and overlap. Overlapping rendered labels should be separated.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx
- size: function
- cause: arc-length intervals substitute for rendered positions
- confidence: sure

## Curved readout rows can overlap even after staggering
- where: packages/ui/src/components/Slider/Slider.module.css:359 (.readoutsAlong > .readoutAlong)
- scenario: Give two nearby thumbs custom readouts containing 24px-high icons. The widths cause the labels to take separate rows, but their centers are moved apart by only one text line height, so the icons still overlap on a shallow arc. The row separation should account for rendered readout heights.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx, packages/ui/src/components/Slider/Slider.module.css
- size: function
- cause: row spacing uses text line height for arbitrary readout content
- confidence: sure

## Bordered straight thumbs overshoot the track at its inside-fit maximum
- where: packages/ui/src/components/Slider/Slider.module.css:101 (.thumb)
- scenario: Render a default slider on a page with ordinary content-box sizing. The 14px tab is 16px wide after its borders, but the rail inset and negative margin each use 7px. The minimum tab starts at the content edge and the maximum tab extends 2px past the content edge, including 1px past the track border. The end thumbs should fit symmetrically.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: line
- cause: thumb width and inset use different box dimensions
- confidence: sure

## Straight below-thumb readouts use a wider span than the thumb rail
- where: packages/ui/src/components/Slider/Slider.module.css:152 (.readoutsBelow)
- scenario: Set a below-thumb slider to overhang and move a thumb to either endpoint. The readout is centered at the outer edge of the root while the corresponding rail endpoint is inside the track's 1px border. The readout and thumb should share the same endpoint positions.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.module.css
- size: line
- cause: readout inset omits the track border
- confidence: sure

## Tall straight stop labels overlap the below-thumb readouts
- where: packages/ui/src/components/Slider/Slider.module.css:220 (.withStopLabels .row)
- scenario: Supply a stop label with a 28px-high icon and select below-thumb readouts. The stop-label area only reserves one text line, so the icon can reach into the readout below it. The reserved space should cover the rendered stop labels.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.module.css, packages/ui/src/components/Slider/SliderMarks.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: fixed height for stop labels that accept React content
- confidence: sure

## The log-scale story accepts domains that crash the preview
- where: packages/ui/src/components/Slider/Slider.stories.tsx:258 (RegionsOnALogScale)
- scenario: Set Min to 0 with the story's numeric control. The story forwards 0 to logScale, which throws because both endpoints must be positive. The controls should keep the domain valid.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: line
- cause: unrestricted numeric controls feed a logarithmic domain
- confidence: sure

## The log-scale story shows a grab cursor on regions that cannot move
- where: packages/ui/src/components/Slider/Slider.stories.module.css:16 (.region)
- scenario: Hover the 1–10 or 100–1000 region in the default log-scale story. Both show a grab cursor, but the region drag handler returns immediately for either outer region. The cursor should invite dragging only in the middle region.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx, packages/ui/src/components/Slider/Slider.stories.module.css
- size: line
- cause: shared region style advertises drag on fixed end regions
- confidence: sure

## Adding one Playground thumb puts it directly on the existing maximum thumb
- where: packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)
- scenario: Open Playground with its default thumbs at 0, 0.5, and 1 and click Add once. The new thumb also gets 1, so the count increases while the new handle covers the old one. Repeated single additions keep stacking handles there. A new thumb should be placed at a free position when the track has room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: function
- cause: each one-at-a-time addition is seeded at fraction 1
- confidence: sure

## The active-range examples hatch over the selected interval once the thumbs cross
- where: packages/ui/src/components/Slider/Slider.stories.tsx:237 (ActiveRangeHatchStory), packages/ui/src/components/Slider/Slider.stories.tsx:306 (HueAlongADialStory)
- scenario: Set the exposed Constraint control to free and drag the first thumb past the second. The examples pass the first value as the low bound even though it is now greater. The two outside overlays then cover the interval between the thumbs instead of leaving it clear.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.stories.tsx
- size: line
- cause: active range assumes thumb array order is value order
- confidence: sure

## The detent examples overflow narrow preview panels
- where: packages/ui/src/components/Slider/Slider.detents.stories.module.css:5 (.wide)
- scenario: Open Many Detents with 280px of usable preview width. Its block stays 320px wide, pushing the last detent and the end label outside the visible preview. The ordinary frame does the same below 260px. Both examples should fit the preview while keeping their preferred widths when space permits.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/Slider.detents.stories.module.css
- size: line
- cause: fixed widths lack a containing-width cap
- confidence: sure

## Files read

packages/ui/src/components/Slider/ReadoutsAlong.tsx
packages/ui/src/components/Slider/ReadoutsBelow.tsx
packages/ui/src/components/Slider/Slider.detents.stories.module.css
packages/ui/src/components/Slider/Slider.detents.stories.tsx
packages/ui/src/components/Slider/Slider.module.css
packages/ui/src/components/Slider/Slider.stories.module.css
packages/ui/src/components/Slider/Slider.stories.tsx
<!-- done: 11 findings, files read: 7 -->
