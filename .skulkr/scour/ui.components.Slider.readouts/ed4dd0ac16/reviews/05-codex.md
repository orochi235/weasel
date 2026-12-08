## Straight readouts stay overlapped when their content grows without a slider render
- where: packages/ui/src/components/Slider/ReadoutsBelow.tsx:44 (ReadoutsBelow)
- scenario: Give nearby thumbs short custom readouts and let a child component expand its text through its own state update. The absolutely positioned spans grow without resizing their parent row, so their old row positions persist and the text overlaps. The growing span should trigger restacking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize observer watches the row instead of its out-of-flow children
- confidence: sure

## Curved readouts can overlap even when the arc-length intervals are disjoint
- where: packages/ui/src/components/Slider/ReadoutsAlong.tsx:20 (ReadoutsAlong)
- scenario: Put two thumbs with equal readouts about 20 px wide at opposite ends of a nearly complete circular track with a 5-degree gap and a 100 px radius. Their positions along the run are more than 600 px apart, so both get row zero, but their rendered readouts are only about 10 px apart and overlap. The stagger calculation should account for where the labels actually render.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: arc-length separation substitutes for projected label separation
- confidence: sure

## The playback-rate story misstates how tightly the linear track crowds its stops
- where: packages/ui/src/components/Slider/Slider.detents.stories.tsx:39 (DetentsPlaybackRate)
- scenario: Place the story's five rates linearly from 0.25 to 4. The first fifth ends at 1, so it contains three stops including its endpoint. The fourth stop, 2, is about 47% across. The example should describe the actual distribution.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incorrect linear fraction
- confidence: sure

## Below-thumb readouts drift from the end-thumb centers
- where: packages/ui/src/components/Slider/Slider.module.css:152 (.readoutsBelow)
- scenario: Render a straight slider with below-thumb readouts and thumbs at both ends. The rail is inset from the track's inner border edges, while the readout row is inset by the same amount from the root's outer edges. The left readout sits one pixel left of its thumb and the right readout sits one pixel right. Both should share the rail's coordinate span.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout row omits the track border inset
- confidence: sure

## Bordered thumbs are off-center without a global box-sizing reset
- where: packages/ui/src/components/Slider/Slider.module.css:101 (.thumb)
- scenario: Mount a straight slider with default 14 px thumbs on a page using the browser's content-box default. Each tab is 16 px wide including its borders, but it is shifted left by just 7 px and the rail reserves just 7 px at each end. Its center is 1 px to the right of its tick, and its right edge protrudes in inside mode. The configured size should describe the outer thumb width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: thumb width and centering math use different box models
- confidence: sure

## Large dot thumbs cover below-thumb readouts on thin tracks
- where: packages/ui/src/components/Slider/Slider.module.css:154 (.readoutsBelow)
- scenario: Set trackHeight to 4, thumbSize to 40, thumbShape to dot, and readoutPlacement to below-thumb. The dot reaches about 18 px below the inner track edge, while the readout begins about 5 px below it. The value is drawn across the dot instead of clearing it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: function
- cause: fixed readout clearance ignores dot protrusion
- confidence: sure

## Tall curved readouts can overlap the next staggered row
- where: packages/ui/src/components/Slider/Slider.module.css:359 (.readoutsAlong > .readoutAlong)
- scenario: Put two thumbs close together on a shallow arc and render one readout as a three-line value using line breaks. The spans are assigned different rows, but the transform moves the second row down by only one line-height. Their rendered boxes still overlap. The row pitch should account for the measured height of the readouts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/ReadoutsAlong.tsx
- size: function
- cause: staggered rows use line-height instead of rendered box height
- confidence: likely

## Adding a thumb in Playground initially hides it over the existing endpoint thumb
- where: packages/ui/src/components/Slider/Slider.stories.tsx:355 (PlaygroundView)
- scenario: Open the default three-thumb Playground and click Add. The existing last thumb is already at max and the new thumb is also assigned max. The counter shows four, but only three distinct handles are visible and a pointer press at the endpoint reaches only the upper handle. Adding a thumb should give it a distinct starting position when the track has room.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every increment places the new thumb at fraction one
- confidence: sure

## The log-scale story's Min control can crash its preview
- where: packages/ui/src/components/Slider/Slider.stories.tsx:258 (RegionsOnALogScale)
- scenario: Set Min to 0 using the story's inherited number control. The render passes that domain straight to logScale, which throws for nonpositive endpoints. The example should keep the domain positive when the controls are edited.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: generic domain controls expose values outside the log scale's domain
- confidence: sure

## Narrow regions in the log-scale story paint their labels across neighboring controls
- where: packages/ui/src/components/Slider/Slider.stories.module.css:8 (.region)
- scenario: Drag the lower thumb toward the upper one until their middle region is narrower than its label. The flex container keeps centering the full from–to text and lets it spill past both edges, over the thumbs and neighboring region labels. The text should fit within its own region or be hidden when it cannot fit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: centered region text has no overflow containment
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
